from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_current_user
from app.db.session import get_pool
from app.schemas.v1 import ConversationCreate, ConversationDetail, ConversationOut, ConversationUpdate, MessageOut

router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
async def create_conversation(payload: ConversationCreate, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        INSERT INTO conversations (user_id, title, subject)
        VALUES ($1::uuid, $2, $3)
        RETURNING id::text AS id, title, subject, is_bookmarked, created_at, updated_at
        """,
        user["id"],
        payload.title.strip() or "New Study Chat",
        payload.subject.strip(),
    )
    return ConversationOut(**dict(row))


@router.get("", response_model=list[ConversationOut])
async def list_conversations(
    q: str = Query(default="", max_length=120),
    user: dict = Depends(get_current_user),
):
    pool = get_pool()
    if q.strip():
        rows = await pool.fetch(
            """
            SELECT id::text AS id, title, subject, is_bookmarked, created_at, updated_at
            FROM conversations
            WHERE user_id = $1::uuid AND deleted_at IS NULL
              AND (title ILIKE $2 OR subject ILIKE $2)
            ORDER BY updated_at DESC
            LIMIT 100
            """,
            user["id"],
            f"%{q.strip()}%",
        )
    else:
        rows = await pool.fetch(
            """
            SELECT id::text AS id, title, subject, is_bookmarked, created_at, updated_at
            FROM conversations
            WHERE user_id = $1::uuid AND deleted_at IS NULL
            ORDER BY updated_at DESC
            LIMIT 100
            """,
            user["id"],
        )
    return [ConversationOut(**dict(r)) for r in rows]


@router.get("/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(conversation_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    conv = await pool.fetchrow(
        """
        SELECT id::text AS id, title, subject, is_bookmarked, created_at, updated_at
        FROM conversations
        WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL
        """,
        conversation_id,
        user["id"],
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    msgs = await pool.fetch(
        """
        SELECT id::text AS id, conversation_id::text AS conversation_id, role, content,
               provider, model, tokens_used, latency_ms, feedback_score, created_at
        FROM messages
        WHERE conversation_id = $1::uuid
        ORDER BY created_at ASC
        """,
        conversation_id,
    )
    return ConversationDetail(**dict(conv), messages=[MessageOut(**dict(m)) for m in msgs])


@router.patch("/{conversation_id}", response_model=ConversationOut)
async def update_conversation(
    conversation_id: str,
    payload: ConversationUpdate,
    user: dict = Depends(get_current_user),
):
    pool = get_pool()
    existing = await pool.fetchrow(
        "SELECT id FROM conversations WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL",
        conversation_id,
        user["id"],
    )
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    row = await pool.fetchrow(
        """
        UPDATE conversations
        SET title = COALESCE($3, title),
            subject = COALESCE($4, subject),
            is_bookmarked = COALESCE($5, is_bookmarked),
            updated_at = NOW()
        WHERE id = $1::uuid AND user_id = $2::uuid
        RETURNING id::text AS id, title, subject, is_bookmarked, created_at, updated_at
        """,
        conversation_id,
        user["id"],
        payload.title.strip() if payload.title is not None else None,
        payload.subject.strip() if payload.subject is not None else None,
        payload.is_bookmarked,
    )
    return ConversationOut(**dict(row))


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(conversation_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    result = await pool.execute(
        """
        UPDATE conversations
        SET deleted_at = NOW()
        WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL
        """,
        conversation_id,
        user["id"],
    )
    if result.endswith("0"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

