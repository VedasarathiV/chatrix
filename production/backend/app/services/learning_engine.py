from app.db.session import get_pool
from app.services.answer_format import format_answer
from app.services.llm_gateway import GatewayKey, complete_chat
from app.services.prompts import build_system_prompt


async def run_interactive_lesson(
    user_id: str,
    subject: str,
    topic: str,
    level: str = "beginner",
    student_question: str = "",
    client_keys: list[GatewayKey] | None = None,
) -> dict:
    pool = get_pool()
    sys_prompt = build_system_prompt(
        intent="study",
        style="simple" if level == "beginner" else "academic",
        custom=(
            f"Interactive Teaching Mode for Subject '{subject}', Topic '{topic}', Level '{level}'. "
            "Break the lesson into clear sections: 1) Core Idea & Analogy, 2) Practical Example, "
            "3) Check-Your-Understanding Question (wait for student's answer before revealing solution)."
        ),
    )
    user_prompt = (
        f"Student follow-up on {topic}: {student_question}"
        if student_question.strip()
        else f"Teach me {topic} in {subject} starting from {level} level."
    )
    result = await complete_chat(
        messages=[{"role": "system", "content": sys_prompt}, {"role": "user", "content": user_prompt}],
        task="study",
        temperature=0.4,
        max_tokens=1600,
        client_keys=client_keys,
    )

    await pool.execute(
        "INSERT INTO study_sessions (user_id, subject, topic, duration_minutes) VALUES ($1::uuid, $2, $3, 15)",
        user_id,
        subject,
        topic,
    )
    await pool.execute(
        """
        INSERT INTO learning_progress (user_id, subject, topic, mastery_score, attempts_count, last_studied_at)
        VALUES ($1::uuid, $2, $3, 25.0, 1, NOW())
        ON CONFLICT (user_id, subject, topic)
        DO UPDATE SET last_studied_at = NOW()
        """,
        user_id,
        subject,
        topic,
    )
    formatted = format_answer(result.reply, intent="study")
    return {
        "subject": subject,
        "topic": topic,
        "level": level,
        "lesson": formatted.reply,
        "sections": formatted.sections,
        "format_version": formatted.format_version,
        "provider": result.provider,
        "model": result.model,
    }

