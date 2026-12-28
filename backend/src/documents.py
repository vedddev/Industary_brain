"""Records uploaded documents in the database (best effort).

Uploading must keep working even when the database is down, so record_uploads() swallows
database errors and just logs them. The other functions let them surface as a 503.
"""
from __future__ import annotations

import logging
import uuid
from typing import Iterable

from sqlalchemy import delete, select
from sqlalchemy.exc import SQLAlchemyError

from src.database import DatabaseUnavailable, session_scope
from src.models import TAG_KINDS, Document, DocumentTag
from src.samples import sample_doc_ids

log = logging.getLogger("documents")

DOCUMENT_TYPES = ("manual", "sop", "maintenance_log", "safety_report")
MAX_TAGS_PER_KIND = 20
MAX_TAG_CHARS = 60


def clean_tags(data) -> dict[str, list[str]]:
    """Tidies {"plant": [...], "machine": [...], "type": [...]}. Raises ValueError with a message for the user."""
    if not isinstance(data, dict) or set(data) - set(TAG_KINDS):
        raise ValueError("Tags must be grouped by plant, machine and type.")
    cleaned = {}
    for kind in TAG_KINDS:
        values = data.get(kind) or []
        if not isinstance(values, list) or not all(isinstance(value, str) for value in values):
            raise ValueError("Each kind of tag must be a list of names.")
        unique = {}
        for value in values:
            if value := " ".join(value.split()):
                unique.setdefault(value.casefold(), value)
        if len(unique) > MAX_TAGS_PER_KIND:
            raise ValueError(f"Use at most {MAX_TAGS_PER_KIND} tags of each kind.")
        if any(len(value) > MAX_TAG_CHARS for value in unique.values()):
            raise ValueError(f"A tag can have at most {MAX_TAG_CHARS} characters.")
        cleaned[kind] = list(unique.values())
    if set(cleaned["type"]) - set(DOCUMENT_TYPES):
        raise ValueError("Unknown document type.")
    return cleaned


def set_tags(user_id: uuid.UUID, tags: dict[str, list[str]], *, document_id: uuid.UUID | None = None, doc_id: str | None = None) -> dict | None:
    """Replaces the tags of one of the user's documents. Returns the document, or None if it is not theirs."""
    with session_scope() as db:
        which = Document.id == document_id if document_id else Document.doc_id == doc_id
        document = db.scalar(select(Document).where(which, Document.user_id == user_id))
        if document is None:
            return None
        # "PUNE" and "Pune" would split one plant into two filters, so keep the spelling already in use.
        others = db.execute(
            select(DocumentTag.kind, DocumentTag.value).join(Document).where(Document.user_id == user_id, Document.id != document.id)
        ).all()
        spelling = {(kind, value.casefold()): value for kind, value in others}
        wanted = [(kind, spelling.get((kind, value.casefold()), value)) for kind in TAG_KINDS for value in tags.get(kind, [])]
        current = {(tag.kind, tag.value): tag for tag in document.tags}
        # Existing rows are kept: removing and re-adding the same tag would break the unique rule.
        document.tags = [current.get(key) or DocumentTag(kind=key[0], value=key[1]) for key in wanted]
        db.flush()
        return _public(document)


def doc_ids_with_tags(user_id: uuid.UUID, tags: dict[str, list[str]]) -> list[str]:
    """Documents that match every kind given, by any of its values."""
    query = select(Document.doc_id).where(Document.user_id == user_id)
    for kind, values in tags.items():
        if values:
            query = query.where(Document.tags.any((DocumentTag.kind == kind) & DocumentTag.value.in_(values)))
    with session_scope() as db:
        return list(db.scalars(query).all())


def _public(document: Document) -> dict:
    return {**document.public_dict(), "sample": document.doc_id in sample_doc_ids()}


def record_uploads(items: Iterable[dict], user_id: uuid.UUID | None = None) -> None:
    """items: dicts with file, doc_id, file_type, size_bytes, chunks (as built by /upload).
    Re-uploading the same content by the same owner updates the row instead of adding another."""
    try:
        with session_scope() as db:
            for item in items:
                owner = Document.user_id == user_id if user_id else Document.user_id.is_(None)
                row = db.scalar(select(Document).where(Document.doc_id == item["doc_id"], owner))
                if row is None:
                    row = Document(user_id=user_id, doc_id=item["doc_id"])
                    db.add(row)
                row.filename = item["file"][:255]
                row.file_type = item["file_type"][:10]
                row.size_bytes = int(item.get("size_bytes", 0))
                row.chunk_count = int(item["chunks"])
                row.page_count = item.get("pages")
    except (DatabaseUnavailable, SQLAlchemyError):
        log.warning("Could not record uploaded documents (database unavailable); upload itself succeeded")


def list_documents(user_id: uuid.UUID, limit: int = 1000) -> list[dict]:
    """Documents owned by one user, newest first."""
    with session_scope() as db:
        rows = db.scalars(
            select(Document).where(Document.user_id == user_id).order_by(Document.created_at.desc()).limit(limit)
        ).all()
        return [_public(row) for row in rows]


def find_document(user_id: uuid.UUID, document_id: uuid.UUID) -> Document | None:
    """One document, only if this user owns it."""
    with session_scope() as db:
        return db.scalar(select(Document).where(Document.id == document_id, Document.user_id == user_id))


def remove_document(user_id: uuid.UUID, document_id: uuid.UUID) -> None:
    with session_scope() as db:
        db.execute(delete(Document).where(Document.id == document_id, Document.user_id == user_id))

