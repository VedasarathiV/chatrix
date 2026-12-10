import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse

from app.core.security import get_current_user
from app.db.session import get_pool
from app.schemas.v1 import (
    ConversationCreate,
    ConversationDetail,
    ConversationOut,
    ConversationShareOut,
    ConversationUpdate,
    MessageOut,
)

router = APIRouter(prefix="/conversations", tags=["conversations"])
public_router = APIRouter(tags=["shared"])


def _conversation_to_markdown(conv: dict, messages: list[dict]) -> str:
    exported = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [f"# {conv['title'] or 'Chatrix conversation'}", ""]
    if conv.get("subject"):
        lines.append(f"Subject: {conv['subject']}")
    lines.append(f"Exported: {exported}")
    lines.append("")
    for m in messages:
        role = "You" if m["role"] == "user" else "Chatrix"
        lines.append(f"## {role}")
        lines.append("")
        lines.append(m["content"])
        if m["role"] == "assistant" and (m.get("provider") or m.get("model")):
            lines.append("")
            lines.append(f"*{m.get('provider', '')} {m.get('model', '')} · {m.get('latency_ms', 0)} ms*".strip())
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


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


@router.get("/{conversation_id}/export")
async def export_conversation(
    conversation_id: str,
    format: str = Query(default="markdown", pattern="^(markdown|json)$"),
    user: dict = Depends(get_current_user),
):
    pool = get_pool()
    conv = await pool.fetchrow(
        """
        SELECT id::text AS id, title, subject
        FROM conversations
        WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL
        """,
        conversation_id,
        user["id"],
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    rows = await pool.fetch(
        """
        SELECT role, content, provider, model, latency_ms, created_at
        FROM messages
        WHERE conversation_id = $1::uuid
        ORDER BY created_at ASC
        """,
        conversation_id,
    )
    messages = [dict(r) for r in rows]
    if format == "json":
        return {
            "id": conv["id"],
            "title": conv["title"],
            "subject": conv["subject"],
            "messages": [
                {
                    "role": m["role"],
                    "content": m["content"],
                    "provider": m["provider"],
                    "model": m["model"],
                    "created_at": m["created_at"].isoformat(),
                }
                for m in messages
            ],
        }
    body = _conversation_to_markdown(dict(conv), messages)
    filename = f"chatrix-{conv['id'][:8]}.md"
    return PlainTextResponse(
        body,
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/{conversation_id}/share", response_model=ConversationShareOut, status_code=status.HTTP_201_CREATED)
async def create_share_link(conversation_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    conv = await pool.fetchrow(
        "SELECT id FROM conversations WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL",
        conversation_id,
        user["id"],
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    existing = await pool.fetchrow(
        """
        SELECT token, conversation_id::text AS conversation_id, created_at
        FROM conversation_shares
        WHERE conversation_id = $1::uuid AND created_by = $2::uuid AND revoked_at IS NULL
        ORDER BY created_at DESC LIMIT 1
        """,
        conversation_id,
        user["id"],
    )
    if existing:
        return ConversationShareOut(
            share_token=existing["token"],
            conversation_id=existing["conversation_id"],
            created_at=existing["created_at"],
        )
    row = await pool.fetchrow(
        """
        INSERT INTO conversation_shares (conversation_id, token, created_by)
        VALUES ($1::uuid, $2, $3::uuid)
        RETURNING token AS share_token, conversation_id::text AS conversation_id, created_at
        """,
        conversation_id,
        secrets.token_urlsafe(24),
        user["id"],
    )
    return ConversationShareOut(**dict(row))


@router.delete("/{conversation_id}/share", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_share_link(conversation_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    result = await pool.execute(
        """
        UPDATE conversation_shares s
        SET revoked_at = NOW()
        FROM conversations c
        WHERE s.conversation_id = c.id
          AND c.id = $1::uuid AND c.user_id = $2::uuid
          AND s.revoked_at IS NULL
        """,
        conversation_id,
        user["id"],
    )
    if result.endswith("0"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share link not found.")


@public_router.get("/shared/{token}")
async def get_shared_conversation(token: str):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        SELECT c.id::text AS id, c.title, c.subject, s.created_at AS shared_at
        FROM conversation_shares s
        JOIN conversations c ON c.id = s.conversation_id
        WHERE s.token = $1 AND s.revoked_at IS NULL AND c.deleted_at IS NULL
        """,
        token,
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared conversation not found.")
    msgs = await pool.fetch(
        """
        SELECT role, content, created_at
        FROM messages
        WHERE conversation_id = $1::uuid
        ORDER BY created_at ASC
        """,
        row["id"],
    )
    return {
        "title": row["title"],
        "subject": row["subject"],
        "shared_at": row["shared_at"].isoformat(),
        "messages": [{"role": m["role"], "content": m["content"]} for m in msgs],
    }

