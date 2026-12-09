import json
import re
from typing import Any

from fastapi import HTTPException

from app.db.session import get_pool
from app.services.llm_gateway import GatewayKey, complete_chat
from app.services.rag import format_rag_context, retrieve_relevant_chunks


def _extract_json_array(raw: str) -> list[dict[str, Any]]:
    cleaned = raw.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence:
        cleaned = fence.group(1).strip()
    data = json.loads(cleaned)
    if not isinstance(data, list):
        raise ValueError("Expected JSON array of quiz questions.")
    return data


async def generate_quiz(
    owner_id: str,
    topic: str,
    subject: str = "General",
    difficulty: str = "medium",
    count: int = 5,
    document_ids: list[str] | None = None,
    client_keys: list[GatewayKey] | None = None,
) -> dict[str, Any]:
    chunks = await retrieve_relevant_chunks(user_id=owner_id, query=topic, document_ids=document_ids, limit=4)
    rag_block = format_rag_context(chunks)

    sys_prompt = (
        "You are Chatrix Quiz Generator. Return ONLY a valid JSON array of objects with keys: "
        '"question_type" ("mcq" or "true_false"), "prompt", "options" (array of {"label": "A", "text": "..."}), '
        '"correct_answer" (option label like "A" or "True"), and "explanation".'
    )
    user_prompt = f"Generate {count} {difficulty} questions on '{topic}' (Subject: {subject})."
    if rag_block:
        user_prompt = f"{rag_block}\n\n{user_prompt}"

    result = await complete_chat(
        messages=[{"role": "system", "content": sys_prompt}, {"role": "user", "content": user_prompt}],
        task="study",
        temperature=0.3,
        max_tokens=1800,
        client_keys=client_keys,
    )

    try:
        questions = _extract_json_array(result.reply)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Quiz model returned invalid JSON: {exc}") from exc

    pool = get_pool()
    first_doc = document_ids[0] if document_ids else None
    async with pool.acquire() as conn:
        async with conn.transaction():
            quiz_row = await conn.fetchrow(
                """
                INSERT INTO quizzes (owner_id, subject, topic, difficulty, document_id)
                VALUES ($1::uuid, $2, $3, $4, $5::uuid)
                RETURNING id::text AS id, subject, topic, difficulty, created_at
                """,
                owner_id,
                subject,
                topic,
                difficulty,
                first_doc,
            )
            quiz_id = quiz_row["id"]
            saved_questions = []
            for idx, q in enumerate(questions[:count], start=1):
                q_type = q.get("question_type", "mcq")
                if q_type not in {"mcq", "true_false", "short_answer"}:
                    q_type = "mcq"
                correct = str(q.get("correct_answer", "")).strip()
                q_row = await conn.fetchrow(
                    """
                    INSERT INTO quiz_questions (quiz_id, question_index, question_type, prompt, correct_answer, explanation)
                    VALUES ($1::uuid, $2, $3, $4, $5, $6)
                    RETURNING id::text AS id, question_index, question_type, prompt
                    """,
                    quiz_id,
                    idx,
                    q_type,
                    str(q.get("prompt", "")).strip(),
                    correct,
                    str(q.get("explanation", "")).strip(),
                )
                opts_out = []
                for opt in q.get("options", []):
                    label = str(opt.get("label", "")).strip()
                    text = str(opt.get("text", "")).strip()
                    is_corr = label.lower() == correct.lower() or text.lower() == correct.lower()
                    await conn.execute(
                        """
                        INSERT INTO quiz_options (question_id, option_label, option_text, is_correct)
                        VALUES ($1::uuid, $2, $3, $4)
                        """,
                        q_row["id"],
                        label,
                        text,
                        is_corr,
                    )
                    opts_out.append({"label": label, "text": text})
                saved_questions.append({**dict(q_row), "options": opts_out})

    return {**dict(quiz_row), "questions": saved_questions}


async def evaluate_quiz_attempt(
    quiz_id: str,
    user_id: str,
    answers: dict[str, str],
) -> dict[str, Any]:
    pool = get_pool()
    quiz = await pool.fetchrow(
        "SELECT id::text AS id, subject, topic FROM quizzes WHERE id = $1::uuid AND owner_id = $2::uuid",
        quiz_id,
        user_id,
    )
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    questions = await pool.fetch(
        """
        SELECT id::text AS id, question_index, prompt, correct_answer, explanation
        FROM quiz_questions
        WHERE quiz_id = $1::uuid
        ORDER BY question_index ASC
        """,
        quiz_id,
    )
    if not questions:
        raise HTTPException(status_code=400, detail="Quiz has no questions.")

    score = 0
    review = []
    weak = False

    async with pool.acquire() as conn:
        async with conn.transaction():
            attempt_row = await conn.fetchrow(
                """
                INSERT INTO quiz_attempts (quiz_id, user_id, score, total_questions)
                VALUES ($1::uuid, $2::uuid, 0, $3)
                RETURNING id::text AS id, completed_at
                """,
                quiz_id,
                user_id,
                len(questions),
            )
            attempt_id = attempt_row["id"]

            for q in questions:
                selected = str(answers.get(q["id"], "")).strip()
                is_correct = selected.lower() == q["correct_answer"].strip().lower()
                if is_correct:
                    score += 1
                await conn.execute(
                    """
                    INSERT INTO quiz_answers (attempt_id, question_id, selected_answer, is_correct)
                    VALUES ($1::uuid, $2::uuid, $3, $4)
                    """,
                    attempt_id,
                    q["id"],
                    selected,
                    is_correct,
                )
                review.append(
                    {
                        "question_id": q["id"],
                        "prompt": q["prompt"],
                        "selected_answer": selected,
                        "correct_answer": q["correct_answer"],
                        "is_correct": is_correct,
                        "explanation": q["explanation"],
                    }
                )

            pct = round((score / len(questions)) * 100.0, 2)
            weak_topics = [quiz["topic"]] if pct < 70.0 else []
            weak = pct < 70.0

            await conn.execute(
                "UPDATE quiz_attempts SET score = $2, weak_topics = $3::jsonb WHERE id = $1::uuid",
                attempt_id,
                score,
                json.dumps(weak_topics),
            )
            await conn.execute(
                """
                INSERT INTO learning_progress (user_id, subject, topic, mastery_score, attempts_count, last_studied_at)
                VALUES ($1::uuid, $2, $3, $4, 1, NOW())
                ON CONFLICT (user_id, subject, topic)
                DO UPDATE SET
                  mastery_score = ROUND(((learning_progress.mastery_score * learning_progress.attempts_count + $4) / (learning_progress.attempts_count + 1))::numeric, 2),
                  attempts_count = learning_progress.attempts_count + 1,
                  last_studied_at = NOW()
                """,
                user_id,
                quiz["subject"],
                quiz["topic"],
                pct,
            )

    return {
        "attempt_id": attempt_id,
        "quiz_id": quiz_id,
        "score": score,
        "total_questions": len(questions),
        "percentage": round((score / len(questions)) * 100.0, 2),
        "weak_topics": [quiz["topic"]] if weak else [],
        "review": review,
    }

