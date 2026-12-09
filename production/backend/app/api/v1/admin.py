from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.db.session import get_pool

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required.")
    return user


@router.get("/metrics")
async def get_metrics(_: dict = Depends(require_admin)):
    pool = get_pool()
    users_count = await pool.fetchval("SELECT COUNT(*) FROM users")
    conv_count = await pool.fetchval("SELECT COUNT(*) FROM conversations WHERE deleted_at IS NULL")
    msg_count = await pool.fetchval("SELECT COUNT(*) FROM messages")
    doc_count = await pool.fetchval("SELECT COUNT(*) FROM documents")
    quiz_count = await pool.fetchval("SELECT COUNT(*) FROM quizzes")
    token_sum = await pool.fetchval("SELECT COALESCE(SUM(tokens_used), 0) FROM messages")
    avg_latency = await pool.fetchval("SELECT COALESCE(AVG(latency_ms), 0)::float FROM messages WHERE role = 'assistant'")

    return {
        "users": int(users_count or 0),
        "conversations": int(conv_count or 0),
        "messages": int(msg_count or 0),
        "documents": int(doc_count or 0),
        "quizzes": int(quiz_count or 0),
        "total_tokens": int(token_sum or 0),
        "avg_assistant_latency_ms": round(float(avg_latency or 0.0), 2),
    }


@router.get("/audit-logs")
async def get_audit_logs(_: dict = Depends(require_admin)):
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT id, user_id::text AS user_id, action, resource_type, resource_id, created_at
        FROM audit_logs
        ORDER BY created_at DESC
        LIMIT 100
        """
    )
    return [dict(r) for r in rows]

