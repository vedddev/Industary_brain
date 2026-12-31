import asyncio
import logging
import os
import secrets
import shutil
import uuid
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Body, Depends, FastAPI, File, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from src.auth import auth_router, register_auth_error_handlers, require_auth, require_csrf, trusted_origin
from src.documents import clean_tags, doc_ids_with_tags, find_document, list_documents, record_uploads, remove_document, set_tags
from src.database import check_database, configure_database, dispose_database, purge_expired_sessions
from src.ingest import IngestError, fingerprint, load_and_split, max_files, max_upload_bytes, preview_text, save_upload
from src.retriever import KnowledgeBaseEmptyError, create_vectorstore, delete_document_vectors, get_retriever
from src.samples import SAMPLES, SAMPLES_DIR
from src.site import Site
from src.rag_chain import LLMError, answer_question, check_key, describe_sources, search_query, supported_providers

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
MAX_QUESTION_CHARS = 4000


def _origins(value: str | None) -> list[str]:
    return [origin.strip().rstrip("/") for origin in (value or "http://localhost:5173").split(",") if origin.strip()]


def _error(message: str, status: int = 400, headers: dict | None = None) -> JSONResponse:
    return JSONResponse({"error": message}, status_code=status, headers=headers)


def _credentials_problem(provider, api_key) -> JSONResponse | None:
    """The error to return for an unusable provider or key, or None if both look fine."""
    if not provider:
        return _error("AI provider is required.")
    if not api_key:
        return _error("API key is required.")
    if not isinstance(provider, str) or not isinstance(api_key, str):
        return _error("Invalid request.")
    if provider.strip().lower() not in supported_providers():
        return _error(f"Unsupported AI provider. Choose one of: {', '.join(supported_providers())}.")
    if not api_key.strip() or len(api_key) > 512:
        return _error("The API key looks invalid.")
    return None


def create_app(test_config: dict | None = None) -> FastAPI:
    # Interactive docs are handy in development but are switched off in production.
    production = os.environ.get("APP_ENV", "development").lower() == "production"
    # A fresh local checkout should be able to use authentication without requiring
    # a separately provisioned database. Production deliberately has no fallback.
    database_url = os.environ.get("DATABASE_URL")
    if not database_url and not production:
        database_url = f"sqlite:///{BASE_DIR / 'data' / 'auth.sqlite3'}"

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        # Startup: clear out expired login sessions now, then once an hour in the background.
        async def cleanup_loop():
            while True:
                try:
                    removed = await run_in_threadpool(purge_expired_sessions)
                    if removed:
                        logging.getLogger("app").info("Purged %d expired sessions", removed)
                except Exception:  # database may be down; try again next round
                    logging.getLogger("app").warning("Session cleanup skipped (database unavailable)")
                await asyncio.sleep(3600)

        task = asyncio.create_task(cleanup_loop())
        try:
            yield
        finally:  # Shutdown: stop the job and close pooled connections.
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
            await run_in_threadpool(dispose_database)

    app = FastAPI(
        title="Industrial Knowledge Intelligence API", lifespan=lifespan,
        docs_url=None if production else "/docs", redoc_url=None, openapi_url=None if production else "/openapi.json",
    )
    origins = _origins(os.environ.get("FRONTEND_ORIGIN"))
    config = {
        "DATABASE_URL": database_url,
        "DATABASE_INIT_RETRIES": int(os.environ.get("DATABASE_INIT_RETRIES", "3")),
        "CORS_ORIGINS": origins,
        "REQUIRE_ORIGIN_CHECK": production,
        "SESSION_COOKIE_NAME": os.environ.get("SESSION_COOKIE_NAME", "iki_session"),
        "SESSION_COOKIE_SECURE": production,
        "SESSION_COOKIE_SAMESITE": os.environ.get("SESSION_COOKIE_SAMESITE", "Lax"),
        "SESSION_DAYS": int(os.environ.get("SESSION_DAYS", "7")),
        "SESSION_MAX_PER_USER": int(os.environ.get("SESSION_MAX_PER_USER", "10")),
        "SESSION_IDLE_MINUTES": int(os.environ.get("SESSION_IDLE_MINUTES", "0")),  # 0 = off
        "SESSION_TOKEN_SECRET": os.environ.get("SESSION_TOKEN_SECRET"),
        "TRUST_PROXY": os.environ.get("TRUST_PROXY", "").lower() in ("1", "true", "yes"),
    }
    if test_config:
        config.update(test_config)
    if not config["SESSION_TOKEN_SECRET"] and not production:
        # Development convenience: a random secret (everyone is logged out on restart).
        config["SESSION_TOKEN_SECRET"] = secrets.token_urlsafe(48)
    app.state.config = config
    # Flask-style attributes, so an existing src/database.py that reads app.config / app.extensions keeps working.
    app.config, app.extensions, app.logger = config, {}, logging.getLogger("app")

    if config["SESSION_COOKIE_SAMESITE"].lower() == "none" and not config["SESSION_COOKIE_SECURE"]:
        raise ValueError("SESSION_COOKIE_SAMESITE=None requires SESSION_COOKIE_SECURE=true")
    if production and not os.environ.get("FRONTEND_ORIGIN") and not test_config:
        raise RuntimeError("FRONTEND_ORIGIN is required in production")
    if production and not os.environ.get("SESSION_TOKEN_SECRET") and not test_config:
        raise RuntimeError("SESSION_TOKEN_SECRET is required in production")
    if len(config["SESSION_TOKEN_SECRET"] or "") < 32:
        raise RuntimeError("SESSION_TOKEN_SECRET must be at least 32 characters (try: python -c \"import secrets;print(secrets.token_urlsafe(48))\")")

    if production and not config["TRUST_PROXY"]:
        logging.getLogger("app").warning(
            "TRUST_PROXY is off. Behind a reverse proxy (Render, Heroku, nginx) set TRUST_PROXY=true, "
            "otherwise all visitors share one login rate limit."
        )

    app.add_middleware(
        CORSMiddleware, allow_origins=config["CORS_ORIGINS"], allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"], allow_headers=["Content-Type", "X-CSRF-Token"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        if production:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if request.url.path.startswith("/auth"):
            response.headers["Cache-Control"] = "no-store"  # never cache anything session-related
        return response

    configure_database(app)
    register_auth_error_handlers(app)
    app.include_router(auth_router)

    upload_dir = Path(os.environ.get("UPLOAD_DIR", BASE_DIR / "uploads"))
    upload_dir.mkdir(parents=True, exist_ok=True)
    app.state.upload_dir = upload_dir
    app.config["UPLOAD_DIR"] = upload_dir

    # Keep the {"error": "..."} shape the frontend already expects.
    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException):
        return _error(str(exc.detail), exc.status_code, getattr(exc, "headers", None))

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError):
        if any(err.get("loc", [""])[0] == "body" for err in exc.errors()):
            return _error("A JSON request body is required.", 400)
        return _error("Invalid request.", 400)

    @app.get("/")
    def home():
        return {"message": "Industrial Knowledge Intelligence API"}

    def read_file(saved: Path, name: str, user) -> tuple[list, dict]:
        """Splits one stored file into chunks for this user, and describes it for the response and the database."""
        chunks = load_and_split(str(saved), display_name=name)
        for chunk in chunks:
            chunk.metadata["owner_id"] = str(user.id)
        first = chunks[0].metadata
        return chunks, {
            "file": name, "chunks": len(chunks), "doc_id": first["doc_id"], "file_type": first["file_type"],
            "size_bytes": saved.stat().st_size, "pages": first.get("page_count"),
        }

    def index_files(chunks: list, files: list[tuple[Path, dict]], user) -> bool:
        """Indexes the chunks, then keeps the files under their permanent names. On failure nothing is kept."""
        try:
            create_vectorstore(chunks)
        except Exception:
            logging.getLogger("app").exception("Vector store update failed")
            for saved, _ in files:
                saved.unlink(missing_ok=True)
            return False
        for saved, details in files:
            os.replace(saved, saved.with_name(details["doc_id"] + saved.suffix))
        record_uploads([details for _, details in files], user.id)  # best effort: never blocks or fails the upload
        return True

    @app.post("/upload", dependencies=[Depends(trusted_origin)])
    def upload_documents(files: list[UploadFile] | None = File(default=None), auth=Depends(require_csrf)):
        _, user = auth
        if not files:
            return _error("No files uploaded", 400)
        if len(files) > max_files():
            return _error(f"Too many files. Upload at most {max_files()} at a time.", 400)

        all_chunks, accepted, skipped = [], [], []  # accepted: (stored file, details)
        for file in files:
            shown_name = Path(file.filename or "").name or "(unnamed file)"
            saved = None
            try:
                user_upload_dir = app.state.upload_dir / str(user.id)
                user_upload_dir.mkdir(parents=True, exist_ok=True)
                saved, name = save_upload(file, user_upload_dir, max_upload_bytes())  # type/size checks, safe name
                chunks, details = read_file(saved, name, user)
            except IngestError as problem:
                skipped.append({"file": shown_name, "error": str(problem)})
            except Exception:
                logging.getLogger("app").exception("Unexpected error while ingesting %s", shown_name)
                skipped.append({"file": shown_name, "error": "This file could not be processed."})
            else:
                all_chunks.extend(chunks)
                accepted.append((saved, details))
                continue
            if saved is not None:  # do not keep files that failed to ingest
                saved.unlink(missing_ok=True)

        if not all_chunks:
            message = skipped[0]["error"] if len(skipped) == 1 else "None of the files could be processed."
            return JSONResponse({"error": message, "skipped": skipped}, status_code=422)
        if not index_files(all_chunks, accepted, user):
            return _error("The documents were read but could not be indexed. Please try again.", 500)
        # "status", "documents" and "chunks" are unchanged; "files" and "skipped" are new extras.
        return {"status": "success", "documents": len(accepted), "chunks": len(all_chunks), "files": [details for _, details in accepted], "skipped": skipped}

    @app.post("/samples", dependencies=[Depends(trusted_origin)])
    def load_samples(auth=Depends(require_csrf)):
        """Adds the fictional sample documents, tagged, to this user's workspace. Safe to repeat."""
        _, user = auth
        folder = app.state.upload_dir / str(user.id)
        folder.mkdir(parents=True, exist_ok=True)
        all_chunks, files = [], []
        for name in SAMPLES:
            copy = folder / f"{uuid.uuid4().hex}{Path(name).suffix}"
            shutil.copyfile(SAMPLES_DIR / name, copy)
            chunks, details = read_file(copy, name, user)
            all_chunks.extend(chunks)
            files.append((copy, details))
        if not index_files(all_chunks, files, user):
            return _error("The sample documents could not be loaded. Please try again.", 500)
        for _, details in files:
            set_tags(user.id, SAMPLES[details["file"]], doc_id=details["doc_id"])
        return {"status": "success", "documents": len(files)}

    @app.get("/documents")
    def documents(auth=Depends(require_auth)):
        _, user = auth
        return {"documents": list_documents(user.id)}

    def stored_file(user, document) -> Path | None:
        folder = app.state.upload_dir / str(user.id)
        current = folder / f"{document.doc_id}.{document.file_type}"
        if current.is_file():
            return current
        older = folder / document.filename  # uploads used to be stored under their original name
        return older if older.is_file() and fingerprint(older) == document.doc_id else None

    @app.get("/documents/{document_id}/preview")
    def preview_document(document_id: uuid.UUID, auth=Depends(require_auth)):
        """PDFs come back as they are; other formats as {"text", "truncated"}, never as something a browser would run."""
        _, user = auth
        document = find_document(user.id, document_id)
        if document is None:
            return _error("Document not found.", 404)
        path = stored_file(user, document)
        if path is None:
            return _error("The original file is no longer on the server. Upload it again to preview it.", 404)
        headers = {"Cache-Control": "private, no-store"}
        if document.file_type == "pdf":
            return FileResponse(path, media_type="application/pdf", headers=headers)
        try:
            text, truncated = preview_text(path)
        except IngestError as problem:
            return _error(str(problem), 422)
        return JSONResponse({"text": text, "truncated": truncated}, headers=headers)

    @app.put("/documents/{document_id}/tags", dependencies=[Depends(trusted_origin)])
    def tag_document(document_id: uuid.UUID, data: dict = Body(...), auth=Depends(require_csrf)):
        _, user = auth
        try:
            tags = clean_tags(data)
        except ValueError as problem:
            return _error(str(problem))
        return set_tags(user.id, tags, document_id=document_id) or _error("Document not found.", 404)

    @app.delete("/documents/{document_id}", dependencies=[Depends(trusted_origin)])
    def delete_document(document_id: uuid.UUID, auth=Depends(require_csrf)):
        _, user = auth
        document = find_document(user.id, document_id)
        if document is None:
            return _error("Document not found.", 404)
        try:
            # Vectors go first: if this fails the document stays listed and can be retried.
            delete_document_vectors(user.id, document.doc_id)
        except Exception:
            logging.getLogger("app").exception("Could not delete document vectors")
            return _error("The document could not be deleted. Please try again.", 503)
        remove_document(user.id, document_id)
        while path := stored_file(user, document):  # both the current and the older location
            path.unlink()
        return {"status": "deleted"}

    @app.post("/chat", dependencies=[Depends(trusted_origin)])
    async def chat(request: Request, auth=Depends(require_csrf)):
        _, user = auth
        try:
            data = await request.json()
        except Exception:
            data = {}
        if not isinstance(data, dict):
            data = {}
        question, provider, api_key = data.get("question"), data.get("provider"), data.get("api_key")
        if not question:
            return _error("Question is required.", 400)
        if problem := _credentials_problem(provider, api_key):
            return problem
        if not isinstance(question, str):
            return _error("Invalid request.", 400)
        question = question.strip()
        if not question:
            return _error("Question is required.", 400)
        if len(question) > MAX_QUESTION_CHARS:
            return _error(f"Question is too long. Keep it under {MAX_QUESTION_CHARS} characters.", 400)
        history = data.get("history")  # optional: [{"role": "user"|"assistant", "content": "..."}] for follow-up questions

        try:
            tags = clean_tags(data.get("tags") or {})  # optional: only search documents with these tags
        except ValueError as problem:
            return _error(str(problem))

        def work():
            doc_ids = doc_ids_with_tags(user.id, tags) if any(tags.values()) else None
            if doc_ids == []:
                return _error("No documents have the selected tags. Change the selection and ask again.", 409)
            try:
                docs = get_retriever(user.id, doc_ids).invoke(search_query(question, history))
            except KnowledgeBaseEmptyError as problem:
                return _error(str(problem), 409)
            except Exception:
                logging.getLogger("app").exception("Document retrieval failed")
                return _error("Document search is temporarily unavailable. Please try again, or contact the administrator if it continues.", 503)
            try:
                result = answer_question(question, docs, provider, api_key, history)
            except LLMError as problem:  # safe, user-facing text; never contains the key
                return _error(problem.message, problem.status)
            # "question", "answer" and "sources" keep their shape; "grounded" and per-source "index"/"cited" are new.
            return {"question": question, "answer": result.answer, "grounded": result.grounded, "sources": describe_sources(result)}

        return await run_in_threadpool(work)

    @app.post("/provider/test", dependencies=[Depends(trusted_origin), Depends(require_csrf)])
    def test_provider_key(data: dict = Body(default={})):
        provider, api_key = data.get("provider"), data.get("api_key")
        if problem := _credentials_problem(provider, api_key):
            return problem
        try:
            check_key(provider, api_key.strip())
        except LLMError as problem:  # safe, user-facing text; never contains the key
            return _error(problem.message, problem.status)
        return {"status": "ok"}

    @app.get("/health")
    def health():
        # A real round trip to the database, not just a flag set at startup.
        return {"status": "healthy", "authentication_database": "ready" if check_database() else "unavailable"}

    return app


app = create_app()
if os.environ.get("FRONTEND_DIR"):  # online, one server gives out the website as well
    app = Site(app, os.environ["FRONTEND_DIR"])

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
