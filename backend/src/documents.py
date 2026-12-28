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
from src.models import Document

log = logging.getLogger("documents")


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
        return [row.public_dict() for row in rows]


def find_document(user_id: uuid.UUID, document_id: uuid.UUID) -> Document | None:
    """One document, only if this user owns it."""
    with session_scope() as db:
        return db.scalar(select(Document).where(Document.id == document_id, Document.user_id == user_id))


def remove_document(user_id: uuid.UUID, document_id: uuid.UUID) -> None:
    with session_scope() as db:
        db.execute(delete(Document).where(Document.id == document_id, Document.user_id == user_id))

