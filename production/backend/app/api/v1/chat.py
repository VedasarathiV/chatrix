import json
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.session import get_pool
from app.schemas.v1 import (
    ChatRequest,
    ChatResponse,
    CitationOut,
    FeedbackRequest,
    MessageEditRequest,
    RegenerateRequest,
    StreamStopRequest,
)
from app.services.answer_format import format_answer
from app.services.llm_gateway import GatewayKey, build_key_pool, complete_chat, stream_chat
from app.services.orchestrator import build_context_messages, detect_intent, ensure_conversation, persist_turn
from app.services.stream_registry import clear_stream, is_stream_stopped, new_stream_id, request_stream_stop
from app.services.voice import MAX_AUDIO_BYTES, transcribe_audio
from app.services.web_search import format_web_context, results_to_dicts, web_search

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


MAX_IMAGES = 4
MAX_IMAGE_CHARS = 7_000_000  # ~5 MB of base64 per image


def _validate_images(images: list[str]) -> list[str]:
    cleaned = [str(u).strip() for u in images if str(u).strip()]
    if len(cleaned) > MAX_IMAGES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=f"Attach at most {MAX_IMAGES} images per message."
        )
    for url in cleaned:
        is_data = url.startswith("data:image/") and ";base64," in url
        is_remote = url.startswith("https://")
        if not (is_data or is_remote):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Each image must be an https:// URL or a data:image/*;base64 payload.",
            )
        if len(url) > MAX_IMAGE_CHARS:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image payload too large (max ~5 MB each).")
    return cleaned


def _resolve_task(payload: ChatRequest) -> str:
    if payload.images and payload.task == "auto":
        return "vision"
    return payload.task


async def _gather_web_sources(task: str, query: str) -> tuple[str, list[dict]]:
    if task != "web":
        return "", []
    settings = get_settings()
    results, _ = await web_search(
        query, limit=5, tavily_key=settings.tavily_api_key, brave_key=settings.brave_api_key
    )
    return format_web_context(results), results_to_dicts(results)


@router.post("/chat", response_model=ChatResponse)
async def chat_completion(payload: ChatRequest, user: dict = Depends(get_current_user)):
    client_keys = [
        GatewayKey(provider=k.provider, api_key=k.api_key, base_url=k.base_url, model=k.model)
        for k in payload.keys
    ]
    images = _validate_images(payload.images)
    task = _resolve_task(payload)
    await _enforce_hosted_limit(user["id"], has_user_keys=len(client_keys) > 0)
    intent = detect_intent(payload.message, payload.task)
    web_block, web_dicts = await _gather_web_sources(task, payload.message)
    user_text = f"{web_block}\n\nUser question: {payload.message}" if web_block else payload.message
    conv_id = await ensure_conversation(user["id"], payload.conversation_id, payload.message)
    ctx_messages, chunks = await build_context_messages(
        conversation_id=conv_id,
        intent=intent,
        explanation_style=payload.explanation_style,
        custom_prompt=payload.system_prompt,
        user_message=user_text,
        user_id=user["id"],
        use_rag=payload.use_rag,
        document_ids=payload.document_ids,
        images=images,
    )
    result = await complete_chat(
        messages=ctx_messages,
        task=task,
        temperature=payload.temperature,
        max_tokens=payload.max_tokens,
        client_keys=client_keys,
    )
    await _increment_hosted_usage(user["id"], has_user_keys=len(client_keys) > 0, tokens_used=result.tokens_used)
    formatted = format_answer(result.reply, intent=intent, citations=[*chunks, *web_dicts])
    stored_user = payload.message + (f"\n\n[{len(images)} image(s) attached]" if images else "")
    msg_id = await persist_turn(
        conversation_id=conv_id,
        user_content=stored_user,
        assistant_content=formatted.reply,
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
        reply=formatted.reply,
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
        web_sources=web_dicts,
        format_version=formatted.format_version,
        sections=[{"heading": s["heading"], "body": s["body"]} for s in formatted.sections],
    )


@router.post("/chat/stream")
async def chat_stream(payload: ChatRequest, user: dict = Depends(get_current_user)):
    client_keys = [
        GatewayKey(provider=k.provider, api_key=k.api_key, base_url=k.base_url, model=k.model)
        for k in payload.keys
    ]
    images = _validate_images(payload.images)
    task = _resolve_task(payload)
    await _enforce_hosted_limit(user["id"], has_user_keys=len(client_keys) > 0)
    intent = detect_intent(payload.message, payload.task)
    web_block, web_dicts = await _gather_web_sources(task, payload.message)
    user_text = f"{web_block}\n\nUser question: {payload.message}" if web_block else payload.message
    stored_user = payload.message + (f"\n\n[{len(images)} image(s) attached]" if images else "")
    conv_id = await ensure_conversation(user["id"], payload.conversation_id, payload.message)
    ctx_messages, chunks = await build_context_messages(
        conversation_id=conv_id,
        intent=intent,
        explanation_style=payload.explanation_style,
        custom_prompt=payload.system_prompt,
        user_message=user_text,
        user_id=user["id"],
        use_rag=payload.use_rag,
        document_ids=payload.document_ids,
        images=images,
    )

    stream_id = await new_stream_id()

    async def event_generator():
        full_reply: list[str] = []
        provider = ""
        model = ""
        latency_ms = 0
        stopped = False
        persisted = False

        async def save_partial() -> str | None:
            joined = "".join(full_reply).strip()
            if not joined:
                return None
            formatted = format_answer(joined, intent=intent, citations=[*chunks, *web_dicts])
            await _increment_hosted_usage(user["id"], has_user_keys=len(client_keys) > 0, tokens_used=0)
            return await persist_turn(
                conversation_id=conv_id,
                user_content=stored_user,
                assistant_content=formatted.reply,
                provider=provider,
                model=model,
                tokens_used=0,
                latency_ms=latency_ms,
                citations=chunks,
            )

        try:
            yield f"data: {json.dumps({'type': 'conversation', 'conversation_id': conv_id, 'intent': intent, 'stream_id': stream_id})}\n\n"
            async for evt in stream_chat(
                messages=ctx_messages,
                task=task,
                temperature=payload.temperature,
                max_tokens=payload.max_tokens,
                client_keys=client_keys,
            ):
                if await is_stream_stopped(stream_id):
                    stopped = True
                    break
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
                formatted = format_answer(joined, intent=intent, citations=[*chunks, *web_dicts])
                await _increment_hosted_usage(user["id"], has_user_keys=len(client_keys) > 0, tokens_used=0)
                msg_id = await persist_turn(
                    conversation_id=conv_id,
                    user_content=stored_user,
                    assistant_content=formatted.reply,
                    provider=provider,
                    model=model,
                    tokens_used=0,
                    latency_ms=latency_ms,
                    citations=chunks,
                )
                persisted = True
                yield f"data: {json.dumps({'type': 'formatted', 'reply': formatted.reply, 'sections': formatted.sections, 'format_version': formatted.format_version, 'web_sources': web_dicts})}\n\n"
                yield f"data: {json.dumps({'type': 'persisted', 'message_id': msg_id, 'stopped': stopped})}\n\n"
            elif stopped:
                yield f"data: {json.dumps({'type': 'stopped', 'stream_id': stream_id})}\n\n"
        except GeneratorExit:
            # Client disconnected (Stop button via connection close): keep partial progress.
            if not persisted:
                await save_partial()
            raise
        finally:
            await clear_stream(stream_id)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/chat/stream/stop")
async def stop_stream(payload: StreamStopRequest, _: dict = Depends(get_current_user)):
    if not await request_stream_stop(payload.stream_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stream not found or already finished.")
    return {"stream_id": payload.stream_id, "stopped": True}


@router.post("/chat/regenerate", response_model=ChatResponse)
async def regenerate_reply(payload: RegenerateRequest, user: dict = Depends(get_current_user)):
    """Generate a fresh assistant reply to the conversation's last user message."""
    pool = get_pool()
    conv = await pool.fetchrow(
        "SELECT id::text AS id FROM conversations WHERE id = $1::uuid AND user_id = $2::uuid AND deleted_at IS NULL",
        payload.conversation_id,
        user["id"],
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    last_user = await pool.fetchrow(
        """
        SELECT content FROM messages
        WHERE conversation_id = $1::uuid AND role = 'user'
        ORDER BY created_at DESC LIMIT 1
        """,
        conv["id"],
    )
    if not last_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Nothing to regenerate yet.")

    client_keys = [
        GatewayKey(provider=k.provider, api_key=k.api_key, base_url=k.base_url, model=k.model)
        for k in payload.keys
    ]
    await _enforce_hosted_limit(user["id"], has_user_keys=len(client_keys) > 0)
    intent = detect_intent(last_user["content"], payload.task)
    web_block, web_dicts = await _gather_web_sources(payload.task, last_user["content"])
    regen_text = f"{web_block}\n\nUser question: {last_user['content']}" if web_block else last_user["content"]
    ctx_messages, chunks = await build_context_messages(
        conversation_id=conv["id"],
        intent=intent,
        explanation_style=payload.explanation_style,
        custom_prompt=payload.system_prompt,
        user_message=regen_text,
    )
    result = await complete_chat(
        messages=ctx_messages,
        task=payload.task,
        temperature=payload.temperature,
        max_tokens=payload.max_tokens,
        client_keys=client_keys,
    )
    await _increment_hosted_usage(user["id"], has_user_keys=len(client_keys) > 0, tokens_used=result.tokens_used)
    formatted = format_answer(result.reply, intent=intent, citations=[*chunks, *web_dicts])
    msg_row = await pool.fetchrow(
        """
        INSERT INTO messages (conversation_id, role, content, provider, model, tokens_used, latency_ms)
        VALUES ($1::uuid, 'assistant', $2, $3, $4, $5, $6)
        RETURNING id::text AS id
        """,
        conv["id"],
        formatted.reply,
        result.provider,
        result.model,
        result.tokens_used,
        result.latency_ms,
    )
    await pool.execute("UPDATE conversations SET updated_at = NOW() WHERE id = $1::uuid", conv["id"])
    return ChatResponse(
        conversation_id=conv["id"],
        message_id=msg_row["id"],
        intent=intent,
        reply=formatted.reply,
        provider=result.provider,
        model=result.model,
        swaps=result.swaps,
        latency_ms=result.latency_ms,
        citations=[],
        web_sources=web_dicts,
        format_version=formatted.format_version,
        sections=[{"heading": s["heading"], "body": s["body"]} for s in formatted.sections],
    )


@router.post("/chat/transcribe")
async def transcribe_voice(
    file: UploadFile = File(...),
    api_key: str = Form(default=""),
    user: dict = Depends(get_current_user),
):
    """Transcribe a voice note with Whisper. Client sends the text to /chat next."""
    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded audio is empty.")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio exceeds 25 MB limit.")
    mime = (file.content_type or "").lower()
    if not (mime.startswith("audio/") or mime.startswith("video/")):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Upload an audio file (mp3, wav, m4a, ogg, webm).")

    settings = get_settings()
    server_key = settings.groq_api_key.split(",")[0].strip() if settings.groq_api_key else ""
    key = api_key.strip() or server_key
    if not key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Voice transcription needs a Groq API key: configure GROQ_API_KEY or pass api_key.",
        )
    await _enforce_hosted_limit(user["id"], has_user_keys=bool(api_key.strip()))
    result = await transcribe_audio(data, file.filename or "voice-note.m4a", mime, key)
    await _increment_hosted_usage(user["id"], has_user_keys=bool(api_key.strip()))
    return result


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

