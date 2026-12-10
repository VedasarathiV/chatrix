"""Account self-service: usage meter, data export, account deletion."""

import json
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.security import get_current_user, verify_password
from app.db.session import get_pool

router = APIRouter(tags=["account"])

HISTORY_DAYS = 14


class AccountDeleteRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)
    confirmation: str = Field(..., min_length=1, max_length=16)


def _jsonable(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, (UUID, Decimal)):
        return str(value)
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_jsonable(v) for v in value]
    return value


@router.get("/usage")
async def get_usage(user: dict = Depends(get_current_user)):
    settings = get_settings()
    pool = get_pool()
    today = await pool.fetchrow(
        """
        SELECT COALESCE(request_count, 0) AS used, COALESCE(tokens_used, 0) AS tokens
        FROM user_daily_usage
        WHERE user_id = $1::uuid AND usage_date = CURRENT_DATE
        """,
        user["id"],
    )
    history = await pool.fetch(
        """
        SELECT usage_date, request_count, tokens_used
        FROM user_daily_usage
        WHERE user_id = $1::uuid
        ORDER BY usage_date DESC
        LIMIT $2
        """,
        user["id"],
        HISTORY_DAYS,
    )
    used = int(today["used"]) if today else 0
    return {
        "daily_limit": settings.daily_hosted_limit,
        "used_today": used,
        "remaining_today": max(settings.daily_hosted_limit - used, 0),
        "tokens_today": int(today["tokens"]) if today else 0,
        "unlimited_with_own_keys": True,
        "history": [
            {"date": r["usage_date"].isoformat(), "requests": r["request_count"], "tokens": r["tokens_used"]}
            for r in history
        ],
    }


@router.get("/account/export")
async def export_my_data(user: dict = Depends(get_current_user)):
    pool = get_pool()
    uid = user["id"]

    profile = await pool.fetchrow("SELECT institution_name, department, semester, academic_regulation FROM user_profiles WHERE user_id = $1::uuid", uid)
    prefs = await pool.fetchrow("SELECT preferred_language, explanation_style, theme FROM user_preferences WHERE user_id = $1::uuid", uid)

    conv_rows = await pool.fetch(
        """
        SELECT id::text AS id, title, subject, is_bookmarked, created_at, updated_at, deleted_at
        FROM conversations WHERE user_id = $1::uuid ORDER BY created_at ASC
        """,
        uid,
    )
    msg_rows = await pool.fetch(
        """
        SELECT m.id::text AS id, m.conversation_id::text AS conversation_id, m.role, m.content,
               m.provider, m.model, m.tokens_used, m.latency_ms, m.feedback_score, m.created_at
        FROM messages m JOIN conversations c ON c.id = m.conversation_id
        WHERE c.user_id = $1::uuid ORDER BY m.created_at ASC
        """,
        uid,
    )
    by_conv: dict[str, list[dict]] = {}
    for m in msg_rows:
        by_conv.setdefault(m["conversation_id"], []).append(_jsonable(dict(m)))
    conversations = [{**_jsonable(dict(c)), "messages": by_conv.get(c["id"], [])} for c in conv_rows]

    doc_rows = await pool.fetch(
        """
        SELECT id::text AS id, title, filename, mime_type, file_size, status, page_count, chunk_count, visibility, created_at
        FROM documents WHERE owner_id = $1::uuid ORDER BY created_at ASC
        """,
        uid,
    )
    chunk_rows = await pool.fetch(
        """
        SELECT dc.document_id::text AS document_id, dc.chunk_index, dc.page_number, dc.content
        FROM document_chunks dc JOIN documents d ON d.id = dc.document_id
        WHERE d.owner_id = $1::uuid ORDER BY dc.document_id, dc.chunk_index ASC
        """,
        uid,
    )
    chunks_by_doc: dict[str, list[dict]] = {}
    for ch in chunk_rows:
        chunks_by_doc.setdefault(ch["document_id"], []).append(_jsonable(dict(ch)))
    documents = [{**_jsonable(dict(d)), "chunks": chunks_by_doc.get(d["id"], [])} for d in doc_rows]

    quiz_rows = await pool.fetch(
        "SELECT id::text AS id, subject, topic, difficulty, created_at FROM quizzes WHERE owner_id = $1::uuid ORDER BY created_at ASC",
        uid,
    )
    quizzes = []
    for q in quiz_rows:
        questions = await pool.fetch(
            "SELECT id::text AS id, question_index, question_type, prompt, correct_answer, explanation FROM quiz_questions WHERE quiz_id = $1::uuid ORDER BY question_index ASC",
            q["id"],
        )
        q_out = _jsonable(dict(q))
        q_out["questions"] = []
        for qu in questions:
            opts = await pool.fetch(
                "SELECT option_label, option_text, is_correct FROM quiz_options WHERE question_id = $1::uuid",
                qu["id"],
            )
            q_out["questions"].append({**_jsonable(dict(qu)), "options": [_jsonable(dict(o)) for o in opts]})
        attempts = await pool.fetch(
            "SELECT id::text AS id, score, total_questions, weak_topics, completed_at FROM quiz_attempts WHERE quiz_id = $1::uuid ORDER BY completed_at ASC",
            q["id"],
        )
        q_out["attempts"] = []
        for a in attempts:
            answers = await pool.fetch(
                "SELECT question_id::text AS question_id, selected_answer, is_correct FROM quiz_answers WHERE attempt_id = $1::uuid",
                a["id"],
            )
            q_out["attempts"].append({**_jsonable(dict(a)), "answers": [_jsonable(dict(x)) for x in answers]})
        quizzes.append(q_out)

    progress = await pool.fetch("SELECT subject, topic, mastery_score, attempts_count, last_studied_at FROM learning_progress WHERE user_id = $1::uuid", uid)
    goals = await pool.fetch("SELECT subject, title, target_date, completed, created_at FROM learning_goals WHERE user_id = $1::uuid", uid)
    sessions = await pool.fetch("SELECT subject, topic, duration_minutes, created_at FROM study_sessions WHERE user_id = $1::uuid", uid)
    memory = await pool.fetch("SELECT category, key, value, updated_at FROM memory_records WHERE user_id = $1::uuid", uid)
    usage = await pool.fetch("SELECT usage_date, request_count, tokens_used FROM user_daily_usage WHERE user_id = $1::uuid ORDER BY usage_date ASC", uid)
    shares = await pool.fetch(
        "SELECT token, conversation_id::text AS conversation_id, created_at, revoked_at FROM conversation_shares WHERE created_by = $1::uuid",
        uid,
    )
    audit = await pool.fetch(
        "SELECT action, resource_type, resource_id, created_at FROM audit_logs WHERE user_id = $1::uuid ORDER BY created_at ASC LIMIT 500",
        uid,
    )

    export = {
        "exported_at": datetime.now().astimezone().isoformat(),
        "user": {"email": user["email"], "full_name": user["full_name"], "role": user["role"]},
        "profile": _jsonable(dict(profile)) if profile else {},
        "preferences": _jsonable(dict(prefs)) if prefs else {},
        "conversations": conversations,
        "documents": documents,
        "quizzes": quizzes,
        "learning_progress": [_jsonable(dict(r)) for r in progress],
        "learning_goals": [_jsonable(dict(r)) for r in goals],
        "study_sessions": [_jsonable(dict(r)) for r in sessions],
        "memory": [_jsonable(dict(r)) for r in memory],
        "usage": [
            {"date": r["usage_date"].isoformat(), "requests": r["request_count"], "tokens": r["tokens_used"]}
            for r in usage
        ],
        "share_links": [_jsonable(dict(r)) for r in shares],
        "audit_logs": [_jsonable(dict(r)) for r in audit],
    }
    body = json.dumps(export, indent=2, ensure_ascii=False)
    return PlainTextResponse(
        body,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="chatrix-my-data.json"'},
    )


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_account(payload: AccountDeleteRequest, user: dict = Depends(get_current_user)):
    if payload.confirmation.strip() != "DELETE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail='Type "DELETE" in confirmation to delete your account.'
        )
    pool = get_pool()
    row = await pool.fetchrow("SELECT password_hash FROM users WHERE id = $1::uuid", user["id"])
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password.")
    # ON DELETE CASCADE removes conversations, documents, quizzes, learning,
    # memory, usage, shares, profile and preferences. Audit rows keep NULL user.
    await pool.execute("DELETE FROM users WHERE id = $1::uuid", user["id"])
