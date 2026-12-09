from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.session import get_pool
from app.schemas.v1 import KeyInput
from app.services.learning_engine import run_interactive_lesson
from app.services.llm_gateway import GatewayKey

router = APIRouter(prefix="/learning", tags=["learning"])


class LessonRequest(BaseModel):
    subject: str = Field(..., min_length=2, max_length=120)
    topic: str = Field(..., min_length=2, max_length=200)
    level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    student_question: str = ""
    keys: list[KeyInput] = []


class GoalCreateRequest(BaseModel):
    subject: str = "General"
    title: str = Field(..., min_length=2, max_length=200)
    target_date: str = ""


@router.post("/lesson")
async def lesson(payload: LessonRequest, user: dict = Depends(get_current_user)):
    client_keys = [GatewayKey(provider=k.provider, api_key=k.api_key) for k in payload.keys]
    return await run_interactive_lesson(
        user_id=user["id"],
        subject=payload.subject,
        topic=payload.topic,
        level=payload.level,
        student_question=payload.student_question,
        client_keys=client_keys,
    )


@router.get("/progress")
async def get_progress(user: dict = Depends(get_current_user)):
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT id::text AS id, subject, topic, mastery_score, attempts_count, last_studied_at
        FROM learning_progress
        WHERE user_id = $1::uuid
        ORDER BY last_studied_at DESC
        """,
        user["id"],
    )
    return [dict(r) for r in rows]


@router.post("/goals", status_code=status.HTTP_201_CREATED)
async def create_goal(payload: GoalCreateRequest, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        INSERT INTO learning_goals (user_id, subject, title, target_date)
        VALUES ($1::uuid, $2, $3, $4)
        RETURNING id::text AS id, subject, title, target_date, completed, created_at
        """,
        user["id"],
        payload.subject.strip(),
        payload.title.strip(),
        payload.target_date.strip(),
    )
    return dict(row)


@router.get("/goals")
async def list_goals(user: dict = Depends(get_current_user)):
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT id::text AS id, subject, title, target_date, completed, created_at
        FROM learning_goals
        WHERE user_id = $1::uuid
        ORDER BY created_at DESC
        """,
        user["id"],
    )
    return [dict(r) for r in rows]


@router.patch("/goals/{goal_id}/complete")
async def complete_goal(goal_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        UPDATE learning_goals
        SET completed = TRUE
        WHERE id = $1::uuid AND user_id = $2::uuid
        RETURNING id::text AS id, subject, title, target_date, completed
        """,
        goal_id,
        user["id"],
    )
    if not row:
        raise HTTPException(status_code=404, detail="Goal not found.")
    return dict(row)

