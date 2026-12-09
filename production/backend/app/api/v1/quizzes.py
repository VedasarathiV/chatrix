from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.session import get_pool
from app.schemas.v1 import KeyInput
from app.services.llm_gateway import GatewayKey
from app.services.quiz_engine import evaluate_quiz_attempt, generate_quiz

router = APIRouter(prefix="/quizzes", tags=["quizzes"])


class QuizGenerateRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    subject: str = "General"
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    count: int = Field(default=5, ge=1, le=20)
    document_ids: list[str] = []
    keys: list[KeyInput] = []


class QuizAttemptRequest(BaseModel):
    answers: dict[str, str]


@router.post("/generate", status_code=status.HTTP_201_CREATED)
async def create_quiz(payload: QuizGenerateRequest, user: dict = Depends(get_current_user)):
    client_keys = [GatewayKey(provider=k.provider, api_key=k.api_key) for k in payload.keys]
    return await generate_quiz(
        owner_id=user["id"],
        topic=payload.topic,
        subject=payload.subject,
        difficulty=payload.difficulty,
        count=payload.count,
        document_ids=payload.document_ids,
        client_keys=client_keys,
    )


@router.get("")
async def list_quizzes(user: dict = Depends(get_current_user)):
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT id::text AS id, subject, topic, difficulty, created_at
        FROM quizzes
        WHERE owner_id = $1::uuid
        ORDER BY created_at DESC
        LIMIT 50
        """,
        user["id"],
    )
    return [dict(r) for r in rows]


@router.get("/{quiz_id}")
async def get_quiz(quiz_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    quiz = await pool.fetchrow(
        "SELECT id::text AS id, subject, topic, difficulty, created_at FROM quizzes WHERE id = $1::uuid AND owner_id = $2::uuid",
        quiz_id,
        user["id"],
    )
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    questions = await pool.fetch(
        "SELECT id::text AS id, question_index, question_type, prompt FROM quiz_questions WHERE quiz_id = $1::uuid ORDER BY question_index ASC",
        quiz_id,
    )
    q_list = []
    for q in questions:
        opts = await pool.fetch(
            "SELECT option_label AS label, option_text AS text FROM quiz_options WHERE question_id = $1::uuid",
            q["id"],
        )
        q_list.append({**dict(q), "options": [dict(o) for o in opts]})
    return {**dict(quiz), "questions": q_list}


@router.post("/{quiz_id}/attempt")
async def attempt_quiz(quiz_id: str, payload: QuizAttemptRequest, user: dict = Depends(get_current_user)):
    return await evaluate_quiz_attempt(quiz_id=quiz_id, user_id=user["id"], answers=payload.answers)


@router.post("/{quiz_id}/evaluate")
async def evaluate_quiz(quiz_id: str, payload: QuizAttemptRequest, user: dict = Depends(get_current_user)):
    return await evaluate_quiz_attempt(quiz_id=quiz_id, user_id=user["id"], answers=payload.answers)

