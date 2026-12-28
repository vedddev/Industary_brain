"""Uploads, deletion, CSRF, retrieval errors and vector-store behaviour."""
import threading

import pytest
from fastapi.testclient import TestClient
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.embeddings import DeterministicFakeEmbedding

import app as app_module
from app import create_app
from src import rag_chain, retriever
from src.auth import reset_rate_limits
from src.rag_chain import AnswerResult, describe_sources

TEXT = b"Tensile strength is measured during a tensile test. " * 4
CHAT = {"question": "What is tensile strength?", "provider": "groq", "api_key": "test-key"}


@pytest.fixture
def store(tmp_path, monkeypatch):
    """A real Chroma collection with offline embeddings."""
    chroma = Chroma(
        persist_directory=str(tmp_path / "vectors"), collection_name="test",
        embedding_function=DeterministicFakeEmbedding(size=16),
    )
    monkeypatch.setattr(retriever, "_vectorstore", chroma)
    return chroma


@pytest.fixture
def client(tmp_path, store):
    reset_rate_limits()
    application = create_app({
        "DATABASE_URL": f"sqlite:///{tmp_path / 'test.sqlite3'}", "DATABASE_INIT_RETRIES": 1,
        "SESSION_TOKEN_SECRET": "test-session-secret-that-is-long-enough-for-validation",
        "SESSION_COOKIE_SECURE": False, "REQUIRE_ORIGIN_CHECK": False,
    })
    application.state.upload_dir = tmp_path / "uploads"
    application.state.upload_dir.mkdir()
    with TestClient(application) as test_client:
        yield test_client


def sign_up(client, email="owner@example.com"):
    body = client.post("/auth/register", json={"email": email, "password": "StrongPassword123!"}).json()
    client.headers["X-CSRF-Token"] = body["csrf_token"]
    return body


def upload(client, name="manual.txt", content=TEXT):
    return client.post("/upload", files={"files": (name, content, "text/plain")})


def stored_files(client):
    return [p for p in client.app.state.upload_dir.rglob("*") if p.is_file()]


@pytest.mark.parametrize("method,path,options", [
    ("POST", "/upload", {"files": {"files": ("a.txt", TEXT, "text/plain")}}),
    ("POST", "/chat", {"json": CHAT}),
    ("POST", "/provider/test", {"json": {"provider": "groq", "api_key": "k"}}),
    ("DELETE", "/documents/00000000-0000-0000-0000-000000000000", {}),
])
def test_writes_without_a_csrf_token_are_rejected(client, method, path, options):
    sign_up(client)
    del client.headers["X-CSRF-Token"]
    assert client.request(method, path, **options).status_code == 403


def test_deleting_a_document_removes_its_row_vectors_and_file(client, store):
    sign_up(client)
    assert upload(client).status_code == 200
    document = client.get("/documents").json()["documents"][0]
    assert store.get()["ids"] and stored_files(client)

    assert client.delete(f"/documents/{document['id']}").status_code == 200

    assert client.get("/documents").json() == {"documents": []}
    assert store.get()["ids"] == []
    assert stored_files(client) == []


def test_a_user_cannot_delete_another_users_document(client, store):
    sign_up(client)
    upload(client)
    document = client.get("/documents").json()["documents"][0]
    sign_up(client, "other@example.com")
    assert client.delete(f"/documents/{document['id']}").status_code == 404
    assert store.get()["ids"] and stored_files(client)


def test_a_failed_upload_does_not_destroy_an_earlier_file_with_the_same_name(client):
    sign_up(client)
    upload(client)
    assert upload(client, content=b"x").status_code == 422
    assert [p.read_bytes() for p in stored_files(client)] == [TEXT]


def test_files_are_not_kept_when_indexing_fails(client, monkeypatch):
    sign_up(client)

    def broken(_chunks):
        raise retriever.VectorStoreError("no")

    monkeypatch.setattr(app_module, "create_vectorstore", broken)
    assert upload(client).status_code == 500
    assert stored_files(client) == []


def test_chat_with_no_documents_asks_for_an_upload(client):
    sign_up(client)
    response = client.post("/chat", json=CHAT)
    assert response.status_code == 409
    assert "Upload" in response.json()["error"]


def test_chat_search_failure_does_not_blame_missing_documents(client, monkeypatch):
    sign_up(client)

    def broken(_user_id):
        raise retriever.VectorStoreError("embedding key rejected")

    monkeypatch.setattr(app_module, "get_retriever", broken)
    response = client.post("/chat", json=CHAT)
    assert response.status_code == 503
    assert "Upload" not in response.json()["error"]


def test_follow_up_questions_search_with_the_previous_question(client, monkeypatch):
    sign_up(client)
    searched = []

    class Recorder:
        def invoke(self, query):
            searched.append(query)
            return []

    monkeypatch.setattr(app_module, "get_retriever", lambda _user_id: Recorder())
    history = [{"role": "user", "content": "Describe pump P-101"}, {"role": "assistant", "content": "It is a pump."}]
    client.post("/chat", json={**CHAT, "question": "What is its limit?", "history": history})
    assert "P-101" in searched[0] and "What is its limit?" in searched[0]


def test_searching_is_not_blocked_while_another_upload_is_indexing(monkeypatch):
    indexing, release, searched = threading.Event(), threading.Event(), threading.Event()

    class SlowStore:
        def add_documents(self, **_):
            indexing.set()
            release.wait(10)

        def get(self, **_):
            return {"ids": ["1"]}

        def as_retriever(self, **_):
            return object()

    monkeypatch.setattr(retriever, "_vectorstore", SlowStore())
    writer = threading.Thread(target=retriever.create_vectorstore, args=([Document(page_content="x")],))
    reader = threading.Thread(target=lambda: (retriever.get_retriever("user"), searched.set()))
    writer.start()
    try:
        assert indexing.wait(5)
        reader.start()
        assert searched.wait(2), "chat waited for the upload to finish"
    finally:
        release.set()
        writer.join(5)
        reader.join(5)


def test_sources_without_pages_do_not_claim_page_one():
    result = AnswerResult("a [1]", True, [1], [Document(page_content="t", metadata={"source": "notes.txt"})])
    assert describe_sources(result)[0]["page"] is None


def test_deleting_also_removes_a_file_stored_under_its_original_name(client):
    """Uploads made before files were named by content hash."""
    sign_up(client)
    upload(client)
    current = stored_files(client)[0]
    current.rename(current.with_name("manual.txt"))
    document = client.get("/documents").json()["documents"][0]
    client.delete(f"/documents/{document['id']}")
    assert stored_files(client) == []


KEY = {"provider": "groq", "api_key": "secret-key-123"}


def test_a_provider_key_can_be_tested(client, monkeypatch):
    used = []

    class Model:
        def invoke(self, _messages):
            return "OK"

    monkeypatch.setattr(rag_chain, "_build_llm", lambda provider, key, *_: used.append((provider, key)) or Model())
    sign_up(client)
    response = client.post("/provider/test", json=KEY)
    assert response.status_code == 200 and response.json() == {"status": "ok"}
    assert used == [("groq", "secret-key-123")]


def test_a_rejected_provider_key_is_explained_and_never_logged_or_echoed(client, monkeypatch, caplog):
    class Model:
        def invoke(self, _messages):
            raise RuntimeError("Invalid API key: secret-key-123")

    monkeypatch.setattr(rag_chain, "_build_llm", lambda *_: Model())
    sign_up(client)
    with caplog.at_level("DEBUG"):
        response = client.post("/provider/test", json=KEY)
    assert response.status_code == 401
    assert "Groq rejected the API key" in response.json()["error"]
    assert "secret-key-123" not in response.text + caplog.text


@pytest.mark.parametrize("body", [{}, {"provider": "groq"}, {"provider": "nope", "api_key": "k"}, {"provider": "groq", "api_key": 5}, {"provider": "groq", "api_key": "  "}])
def test_an_invalid_key_test_request_is_refused(client, body):
    sign_up(client)
    assert client.post("/provider/test", json=body).status_code == 400


def test_testing_a_key_requires_a_session(client):
    assert client.post("/provider/test", json=KEY).status_code == 401


def make_pdf(pages):
    """A small real PDF with one line of text on each page."""
    kids = " ".join(f"{4 + i * 2} 0 R" for i in range(len(pages)))
    objects = ["<< /Type /Catalog /Pages 2 0 R >>", f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>",
               "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    for i, text in enumerate(pages):
        stream = f"BT /F1 12 Tf 40 700 Td ({text}) Tj ET" if text else ""
        objects.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + i * 2} 0 R >>")
        objects.append(f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream")
    out, offsets = b"%PDF-1.4\n", []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n{body}\nendobj\n".encode()
    table = "".join(f"{offset:010d} 00000 n \n" for offset in offsets)
    return out + f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n{table}trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{len(out)}\n%%EOF".encode()


def listed(client):
    return client.get("/documents").json()["documents"]


def test_documents_report_their_page_count_and_an_upload_time_with_a_zone(client):
    sign_up(client)
    pdf = make_pdf(["Bearing torque is 45 Nm for this pump housing.", "", "Replace the seal every 4000 running hours."])
    assert upload(client, "pump.pdf", pdf).status_code == 200
    assert upload(client, "notes.txt").status_code == 200
    found = {document["name"]: document for document in listed(client)}
    assert found["pump.pdf"]["pages"] == 3  # the blank page counts too
    assert found["notes.txt"]["pages"] is None
    assert found["pump.pdf"]["created_at"].endswith("+00:00")


def test_preview_returns_the_pdf_itself_and_readable_text_for_other_files(client):
    sign_up(client)
    pdf = make_pdf(["Bearing torque is 45 Nm for this pump housing."])
    upload(client, "pump.pdf", pdf)
    upload(client, "notes.txt")
    ids = {document["name"]: document["id"] for document in listed(client)}
    response = client.get(f"/documents/{ids['pump.pdf']}/preview")
    assert response.content == pdf and response.headers["content-type"] == "application/pdf"
    assert "no-store" in response.headers["cache-control"]
    assert client.get(f"/documents/{ids['notes.txt']}/preview").json() == {"text": TEXT.decode().strip(), "truncated": False}


def test_a_preview_is_only_for_the_owner_and_explains_a_missing_file(client):
    sign_up(client)
    upload(client)
    document_id = listed(client)[0]["id"]
    for path in stored_files(client):
        path.unlink()
    missing = client.get(f"/documents/{document_id}/preview")
    assert missing.status_code == 404 and "no longer on the server" in missing.json()["error"]
    client.cookies.clear()
    assert client.get(f"/documents/{document_id}/preview").status_code == 401
    sign_up(client, "other@example.com")
    assert client.get(f"/documents/{document_id}/preview").json()["error"] == "Document not found."
