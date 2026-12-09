from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.session import get_pool
from app.services.rag import ingest_document, retrieve_relevant_chunks

router = APIRouter(prefix="/documents", tags=["documents"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    document_ids: list[str] = []
    limit: int = Field(default=5, ge=1, le=20)


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    visibility: str = Form(default="private"),
    user: dict = Depends(get_current_user),
):
    if visibility not in {"private", "institution"}:
        raise HTTPException(status_code=400, detail="visibility must be 'private' or 'institution'.")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 10 MB limit.")

    return await ingest_document(
        owner_id=user["id"],
        filename=file.filename or "document.txt",
        mime_type=file.content_type or "application/octet-stream",
        data=data,
        title=title,
        visibility=visibility,
    )


@router.get("")
async def list_documents(user: dict = Depends(get_current_user)):
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT id::text AS id, title, filename, mime_type, file_size, status,
               page_count, chunk_count, visibility, created_at, updated_at
        FROM documents
        WHERE owner_id = $1::uuid OR visibility = 'institution'
        ORDER BY created_at DESC
        LIMIT 100
        """,
        user["id"],
    )
    return [dict(r) for r in rows]


@router.get("/{document_id}")
async def get_document(document_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        SELECT id::text AS id, owner_id::text AS owner_id, title, filename, mime_type,
               file_size, status, error_message, page_count, chunk_count, visibility,
               created_at, updated_at
        FROM documents
        WHERE id = $1::uuid AND (owner_id = $2::uuid OR visibility = 'institution')
        """,
        document_id,
        user["id"],
    )
    if not row:
        raise HTTPException(status_code=404, detail="Document not found.")
    return dict(row)


@router.get("/{document_id}/status")
async def get_document_status(document_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        SELECT id::text AS id, status, error_message, page_count, chunk_count, updated_at
        FROM documents
        WHERE id = $1::uuid AND (owner_id = $2::uuid OR visibility = 'institution')
        """,
        document_id,
        user["id"],
    )
    if not row:
        raise HTTPException(status_code=404, detail="Document not found.")
    return dict(row)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(document_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    res = await pool.execute(
        "DELETE FROM documents WHERE id = $1::uuid AND owner_id = $2::uuid",
        document_id,
        user["id"],
    )
    if res.endswith("0"):
        raise HTTPException(status_code=404, detail="Document not found.")


@router.post("/search")
async def search_documents(payload: SearchRequest, user: dict = Depends(get_current_user)):
    chunks = await retrieve_relevant_chunks(
        user_id=user["id"],
        query=payload.query,
        document_ids=payload.document_ids,
        limit=payload.limit,
    )
    return {
        "query": payload.query,
        "results": [
            {
                "chunk_id": c.chunk_id,
                "document_id": c.document_id,
                "title": c.title,
                "filename": c.filename,
                "page_number": c.page_number,
                "snippet": c.content[:280],
                "score": c.score,
            }
            for c in chunks
        ],
    }

