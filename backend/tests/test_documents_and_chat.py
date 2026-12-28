"""Uploads, deletion, CSRF, retrieval errors and vector-store behaviour."""
import threading

import pytest
from fastapi.testclient import TestClient
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.embeddings import DeterministicFakeEmbedding

import app as app_module
from app import create_app
from src import retriever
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
