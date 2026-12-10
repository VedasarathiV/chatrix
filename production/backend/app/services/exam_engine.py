from app.services.answer_format import format_answer
from app.services.llm_gateway import CompletionResult, GatewayKey, complete_chat
from app.services.prompts import build_system_prompt
from app.services.rag import RetrievedChunk, format_rag_context, retrieve_relevant_chunks

MARK_TEMPLATES: dict[int, str] = {
    2: "Write a crisp 2-mark university exam answer: 2-4 sentences, exact definition, and one key example or formula.",
    5: "Write a 5-mark university exam answer: Definition, 4-5 clear bullet points, a compact example or Mermaid diagram, and 2 advantages.",
    10: "Write a 10-mark university exam answer: Introduction, Core Theory/Architecture, Step-by-Step Worked Example, Mermaid Diagram, Advantages & Limitations, Conclusion.",
    13: "Write a 13-mark university exam answer (Anna University / standard engineering format): Formal Definition, Detailed Explanation with Subheadings, Mathematical/Algorithmic Steps, Diagram, Real-World Applications, Comparison/Tradeoffs, Conclusion.",
    16: "Write a comprehensive 16-mark university exam answer covering full theory, derivations/algorithms, worked numerical/code example, Mermaid diagram, advantages/disadvantages, applications, and summary.",
}


async def generate_exam_answer(
    user_id: str,
    topic: str,
    marks: int,
    subject: str = "",
    document_ids: list[str] | None = None,
    client_keys: list[GatewayKey] | None = None,
) -> tuple[CompletionResult, list[RetrievedChunk]]:
    template = MARK_TEMPLATES.get(marks, MARK_TEMPLATES[5])
    chunks = await retrieve_relevant_chunks(user_id=user_id, query=topic, document_ids=document_ids, limit=4)
    rag_block = format_rag_context(chunks)

    sys_prompt = build_system_prompt(
        intent="exam",
        style="exam",
        custom=f"Subject: {subject or 'General'}\nFormat requirement: {template}",
    )
    user_prompt = f"Topic / Question ({marks} marks): {topic}"
    if rag_block:
        user_prompt = f"{rag_block}\n\n{user_prompt}"

    result = await complete_chat(
        messages=[
            {"role": "system", "content": sys_prompt},
            {"role": "user", "content": user_prompt},
        ],
        task="exam",
        temperature=0.3,
        max_tokens=2000 if marks >= 10 else 1000,
        client_keys=client_keys,
    )
    formatted = format_answer(result.reply, intent="exam", citations=chunks)
    result.reply = formatted.reply
    return result, chunks

