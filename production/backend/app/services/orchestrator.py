import re
from typing import Any

from app.db.session import get_pool
from app.services.prompts import build_system_prompt
from app.services.rag import RetrievedChunk, format_rag_context, retrieve_relevant_chunks

MAX_HISTORY_MESSAGES = 14


def detect_intent(message: str, explicit_task: str = "auto") -> str:
    if explicit_task in {"study", "exam", "code", "math"}:
        return explicit_task

    text = message.lower()
    if re.search(r"\b(2-mark|5-mark|10-mark|13-mark|16-mark|important question|exam|syllabus|pyq)\b", text):
        return "exam"
    if re.search(r"\b(python|java|c\+\+|javascript|typescript|sql|debug|error|exception|code|algorithm)\b", text):
        return "code"
    if re.search(r"\b(integral|derivative|matrix|probability|equation|solve|theorem|proof|calculus)\b", text):
        return "math"
    if re.search(r"\b(explain|teach|what is|difference between|compare|notes|summarize)\b", text):
        return "study"
    return "general"


async def ensure_conversation(user_id: str, conversation_id: str | None, first_message: str) -> str:
    pool = get_pool()
    if conversation_id:
        row = await pool.fetchrow(
            "SELECT id::text AS id FROM conversations WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL",
            conversation_id,
            user_id,
        )
        if row:
            return row["id"]

    title = first_message.strip()[:48] + ("..." if len(first_message.strip()) > 48 else "")
    row = await pool.fetchrow(
        "INSERT INTO conversations (user_id, title) VALUES ($1::uuid, $2) RETURNING id::text AS id",
        user_id,
        title or "New Study Chat",
    )
    return row["id"]


async def build_context_messages(
    conversation_id: str,
    intent: str,
    explanation_style: str,
    custom_prompt: str,
    user_message: str,
    user_id: str = "",
    use_rag: bool = False,
    document_ids: list[str] | None = None,
    images: list[str] | None = None,
) -> tuple[list[dict[str, Any]], list[RetrievedChunk]]:
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT role, content
        FROM messages
        WHERE conversation_id = $1::uuid
        ORDER BY created_at DESC
        LIMIT $2
        """,
        conversation_id,
        MAX_HISTORY_MESSAGES,
    )
    history = [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]
    system_prompt = build_system_prompt(intent=intent, style=explanation_style, custom=custom_prompt)
    chunks: list[RetrievedChunk] = []
    final_user = user_message
    if (use_rag or document_ids) and user_id:
        chunks = await retrieve_relevant_chunks(
            user_id=user_id,
            query=user_message,
            document_ids=document_ids,
            limit=4,
        )
        rag_block = format_rag_context(chunks)
        if rag_block:
            final_user = f"{rag_block}\n\nStudent question: {user_message}"

    user_content: str | list[dict[str, Any]] = final_user
    if images:
        # Images ride only on the current turn; history stays text-only to save tokens.
        user_content = [{"type": "text", "text": final_user or "Describe and analyze these images."}]
        user_content += [{"type": "image_url", "image_url": {"url": url}} for url in images]

    return [{"role": "system", "content": system_prompt}, *history, {"role": "user", "content": user_content}], chunks


async def persist_turn(
    conversation_id: str,
    user_content: str,
    assistant_content: str,
    provider: str,
    model: str,
    tokens_used: int,
    latency_ms: int,
    citations: list[RetrievedChunk] | None = None,
) -> str:
    pool = get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute(
                "INSERT INTO messages (conversation_id, role, content) VALUES ($1::uuid, 'user', $2)",
                conversation_id,
                user_content,
            )
            assistant_row = await conn.fetchrow(
                """
                INSERT INTO messages (conversation_id, role, content, provider, model, tokens_used, latency_ms)
                VALUES ($1::uuid, 'assistant', $2, $3, $4, $5, $6)
                RETURNING id::text AS id
                """,
                conversation_id,
                assistant_content,
                provider,
                model,
                tokens_used,
                latency_ms,
            )
            for c in citations or []:
                await conn.execute(
                    """
                    INSERT INTO citations (message_id, document_id, chunk_id, page_number, snippet, score)
                    VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6)
                    """,
                    assistant_row["id"],
                    c.document_id,
                    c.chunk_id,
                    c.page_number,
                    c.content[:240],
                    c.score,
                )
            await conn.execute(
                "UPDATE conversations SET updated_at = NOW() WHERE id = $1::uuid",
                conversation_id,
            )
    return assistant_row["id"]

