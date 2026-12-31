"""Citations, document tags, questions limited to tags, and the sample documents."""
import pytest
from langchain_core.documents import Document

import app as app_module
from src.rag_chain import AnswerResult, describe_sources
from test_documents_and_chat import CHAT, client, listed, sign_up, store, upload  # noqa: F401 (fixtures)

PUMP = b"The pump bearing torque is 45 Nm. Check it every month before starting. " * 3
FAN = b"The fan belt tension is 80 N. Replace the belt once every year in spring. " * 3
TAGS = {"plant": ["Pune"], "machine": ["P-101"], "type": ["manual"]}


@pytest.fixture
def two_documents(client):  # noqa: F811
    sign_up(client)
    upload(client, "pump.txt", PUMP)
    upload(client, "fan.txt", FAN)
    return {document["name"]: document["id"] for document in listed(client)}


@pytest.fixture
def searched(monkeypatch):
    """Records which files each question was answered from."""
    seen = []

    def answer(question, docs, *_):
        seen.append({document.metadata["source"] for document in docs})
        return AnswerResult("Answer [1]", True, [1], list(docs))

    monkeypatch.setattr(app_module, "answer_question", answer)
    return seen


def test_a_cited_source_identifies_its_document_and_full_passage():
    text = "x" * 900
    documents = [Document(page_content=text, metadata={"source": "a.pdf", "page": 2, "doc_id": "abc"}) for _ in range(2)]
    cited, other = describe_sources(AnswerResult("See [1]", True, [1], documents))
    assert (cited["doc_id"], cited["page"], cited["passage"]) == ("abc", 3, text)
    assert "passage" not in other  # only what the answer relies on is sent in full


def test_tags_are_saved_tidied_and_kept_when_the_file_is_uploaded_again(client, two_documents):  # noqa: F811
    messy = {"plant": ["  Pune ", "pune"], "machine": ["P-101", ""], "type": ["manual"]}
    response = client.put(f"/documents/{two_documents['pump.txt']}/tags", json=messy)
    assert response.status_code == 200 and response.json()["tags"] == TAGS
    client.put(f"/documents/{two_documents['fan.txt']}/tags", json={"plant": ["PUNE"]})
    upload(client, "pump.txt", PUMP)
    found = {document["name"]: document["tags"] for document in listed(client)}
    assert found["pump.txt"] == TAGS
    assert found["fan.txt"] == {"plant": ["Pune"], "machine": [], "type": []}  # same spelling as before


@pytest.mark.parametrize("body", [{"type": ["poem"]}, {"plant": "Pune"}, {"plant": [5]}, {"plant": ["x" * 61]}, {"machine": [str(i) for i in range(21)]}, {"colour": ["red"]}])
def test_bad_tags_are_refused(client, two_documents, body):  # noqa: F811
    assert client.put(f"/documents/{two_documents['pump.txt']}/tags", json=body).status_code == 400


def test_only_the_owner_can_tag_and_a_csrf_token_is_needed(client, two_documents):  # noqa: F811
    path = f"/documents/{two_documents['pump.txt']}/tags"
    token = client.headers.pop("X-CSRF-Token")
    assert client.put(path, json=TAGS).status_code == 403
    client.headers["X-CSRF-Token"] = token
    client.cookies.clear()
    sign_up(client, "other@example.com")
    assert client.put(path, json=TAGS).status_code == 404


def test_a_question_can_be_limited_to_tags(client, two_documents, searched):  # noqa: F811
    client.put(f"/documents/{two_documents['pump.txt']}/tags", json=TAGS)
    client.put(f"/documents/{two_documents['fan.txt']}/tags", json={"plant": ["Pune"], "machine": ["F-7"]})
    client.post("/chat", json=CHAT)
    client.post("/chat", json={**CHAT, "tags": {"machine": ["P-101"]}})
    client.post("/chat", json={**CHAT, "tags": {"plant": ["Pune"], "machine": ["F-7", "P-101"]}})
    assert searched == [{"pump.txt", "fan.txt"}, {"pump.txt"}, {"pump.txt", "fan.txt"}]
    nothing = client.post("/chat", json={**CHAT, "tags": {"plant": ["Pune"], "machine": ["Z-9"]}})
    assert nothing.status_code == 409 and "No documents have" in nothing.json()["error"]
    assert client.post("/chat", json={**CHAT, "tags": {"plant": "Pune"}}).status_code == 400
    assert len(searched) == 3


def test_deleting_a_tagged_document_works(client, two_documents):  # noqa: F811
    client.put(f"/documents/{two_documents['pump.txt']}/tags", json=TAGS)
    assert client.delete(f"/documents/{two_documents['pump.txt']}").status_code == 200
    assert [document["name"] for document in listed(client)] == ["fan.txt"]


def test_samples_load_once_are_labelled_and_can_be_deleted(client, store):  # noqa: F811
    sign_up(client)
    upload(client, "pump.txt", PUMP)
    assert client.post("/samples").status_code == 200
    chunks = len(store.get()["ids"])
    assert client.post("/samples").status_code == 200  # again: nothing is duplicated
    assert len(store.get()["ids"]) == chunks
    documents = listed(client)
    samples = [document for document in documents if document["sample"]]
    assert len(documents) == len(samples) + 1 and len(samples) >= 4
    assert all(document["name"].startswith("SAMPLE - ") and document["tags"]["machine"] for document in samples)
    assert any(document["file_type"] == "pdf" and document["pages"] > 1 for document in samples)
    assert {kind for document in samples for kind in document["tags"]["type"]} == {"manual", "sop", "maintenance_log", "safety_report"}
    for document in samples:
        assert client.get(f"/documents/{document['id']}/preview").status_code == 200
        assert client.delete(f"/documents/{document['id']}").status_code == 200
    assert client.post("/samples").status_code == 200  # the originals are untouched


def test_a_csv_preview_uses_the_wording_that_answers_cite(client, store):  # noqa: F811
    sign_up(client)
    upload(client, "log.csv", b"Date,Fault\n2026-01-04,Seal leak on the drive end of the pump\n")
    preview = client.get(f"/documents/{listed(client)[0]['id']}/preview").json()["text"]
    assert store.get()["documents"][0] in preview
