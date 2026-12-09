import json
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.session import get_pool
from app.schemas.v1 import ChatRequest, ChatResponse, CitationOut, FeedbackRequest, MessageEditRequest
from app.services.llm_gateway import GatewayKey, build_key_pool, complete_chat, stream_chat
from app.services.orchestrator import build_context_messages, detect_intent, ensure_conversation, persist_turn

router = APIRouter(tags=["chat"])


async def _enforce_hosted_limit(user_id: str, has_user_keys: bool) -> None:
    if has_user_keys:
        return
    settings = get_settings()
    pool = get_pool()
    used = await pool.fetchval(
        "SELECT COALESCE(request_count, 0) FROM user_daily_usage WHERE user_id = $1::uuid AND usage_date = CURRENT_DATE",
        user_id,
    )
    if int(used or 0) >= settings.daily_hosted_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Daily hosted free limit reached ({settings.daily_hosted_limit}/{settings.daily_hosted_limit}). "
                "Add your own free API key in API Key Pool for unlimited chats."
            ),
        )


async def _increment_hosted_usage(user_id: str, has_user_keys: bool, tokens_used: int = 0) -> None:
    if has_user_keys:
        return
    pool = get_pool()
    await pool.execute(
        """
        INSERT INTO user_daily_usage (user_id, usage_date, request_count, tokens_used)
        VALUES ($1::uuid, CURRENT_DATE, 1, $2)
        ON CONFLICT (user_id, usage_date)
        DO UPDATE SET
          request_count = user_daily_usage.request_count + 1,
          tokens_used = user_daily_usage.tokens_used + $2,
          updated_at = NOW()
        """,
        user_id,
        tokens_used,
    )


@router.post("/chat", response_model=ChatResponse)
async def chat_completion(payload: ChatRequest, user: dict = Depends(get_current_user)):
    client_keys = [
        GatewayKey(provider=k.provider, api_key=k.api_key, base_url=k.base_url, model=k.model)
        for k in payload.keys
    ]
    await _enforce_hosted_limit(user["id"], has_user_keys=len(client_keys) > 0)
    intent = detect_intent(payload.message, payload.task)
    conv_id = await ensure_conversation(user["id"], payload.conversation_id, payload.message)
    ctx_messages, chunks = await build_context_messages(
        conversation_id=conv_id,
        intent=intent,
        explanation_style=payload.explanation_style,
        custom_prompt=payload.system_prompt,
        user_message=payload.message,
        user_id=user["id"],
        use_rag=payload.use_rag,
        document_ids=payload.document_ids,
    )
    result = await complete_chat(
        messages=ctx_messages,
        task=payload.task,
        temperature=payload.temperature,
        max_tokens=payload.max_tokens,
        client_keys=client_keys,
    )
    await _increment_hosted_usage(user["id"], has_user_keys=len(client_keys) > 0, tokens_used=result.tokens_used)
    msg_id = await persist_turn(
        conversation_id=conv_id,
        user_content=payload.message,
        assistant_content=result.reply,
        provider=result.provider,
        model=result.model,
        tokens_used=result.tokens_used,
        latency_ms=result.latency_ms,
        citations=chunks,
    )
    return ChatResponse(
        conversation_id=conv_id,
        message_id=msg_id,
        intent=intent,
        reply=result.reply,
        provider=result.provider,
        model=result.model,
        swaps=result.swaps,
        latency_ms=result.latency_ms,
        citations=[
            CitationOut(
                document_id=c.document_id,
                filename=c.filename,
                page_number=c.page_number,
                snippet=c.content[:180],
            )
            for c in chunks
        ],
    )


@router.post("/chat/stream")
async def chat_stream(payload: ChatRequest, user: dict = Depends(get_current_user)):
    client_keys = [
        GatewayKey(provider=k.provider, api_key=k.api_key, base_url=k.base_url, model=k.model)
        for k in payload.keys
    ]
    await _enforce_hosted_limit(user["id"], has_user_keys=len(client_keys) > 0)
    intent = detect_intent(payload.message, payload.task)
    conv_id = await ensure_conversation(user["id"], payload.conversation_id, payload.message)
    ctx_messages, chunks = await build_context_messages(
        conversation_id=conv_id,
        intent=intent,
        explanation_style=payload.explanation_style,
        custom_prompt=payload.system_prompt,
        user_message=payload.message,
        user_id=user["id"],
        use_rag=payload.use_rag,
        document_ids=payload.document_ids,
    )

    async def event_generator():
        full_reply: list[str] = []
        provider = ""
        model = ""
        latency_ms = 0
        yield f"data: {json.dumps({'type': 'conversation', 'conversation_id': conv_id, 'intent': intent})}\n\n"
        async for evt in stream_chat(
            messages=ctx_messages,
            task=payload.task,
            temperature=payload.temperature,
            max_tokens=payload.max_tokens,
            client_keys=client_keys,
        ):
            if evt.get("type") == "meta":
                provider = evt.get("provider", "")
                model = evt.get("model", "")
            elif evt.get("type") == "delta":
                full_reply.append(evt.get("text", ""))
            elif evt.get("type") == "done":
                latency_ms = int(evt.get("latency_ms", 0))
            yield f"data: {json.dumps(evt)}\n\n"

        joined = "".join(full_reply).strip()
        if joined:
            await _increment_hosted_usage(user["id"], has_user_keys=len(client_keys) > 0, tokens_used=0)
            msg_id = await persist_turn(
                conversation_id=conv_id,
                user_content=payload.message,
                assistant_content=joined,
                provider=provider,
                model=model,
                tokens_used=0,
                latency_ms=latency_ms,
                citations=chunks,
            )
            yield f"data: {json.dumps({'type': 'persisted', 'message_id': msg_id})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.patch("/messages/{message_id}")
async def edit_message(
    message_id: str,
    payload: MessageEditRequest,
    user: dict = Depends(get_current_user),
):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        UPDATE messages m
        SET content = $3
        FROM conversations c
        WHERE m.id = $1::uuid
          AND m.conversation_id = c.id
          AND c.user_id = $2::uuid
          AND c.deleted_at IS NULL
        RETURNING m.id::text AS id, m.content
        """,
        message_id,
        user["id"],
        payload.content.strip(),
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found.")
    return dict(row)


@router.post("/messages/{message_id}/feedback")
async def message_feedback(
    message_id: str,
    payload: FeedbackRequest,
    user: dict = Depends(get_current_user),
):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        UPDATE messages m
        SET feedback_score = $3
        FROM conversations c
        WHERE m.id = $1::uuid
          AND m.conversation_id = c.id
          AND c.user_id = $2::uuid
          AND c.deleted_at IS NULL
        RETURNING m.id::text AS id, m.feedback_score
        """,
        message_id,
        user["id"],
        payload.score,
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found.")
    return dict(row)

