from typing import Literal
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.schemas.v1 import KeyInput
from app.services.answer_format import FORMAT_VERSION, parse_sections
from app.services.exam_engine import generate_exam_answer
from app.services.llm_gateway import GatewayKey

router = APIRouter(prefix="/exam", tags=["exam"])


class ExamAnswerRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=2000)
    marks: Literal[2, 5, 10, 13, 16] = 5
    subject: str = ""
    document_ids: list[str] = []
    keys: list[KeyInput] = []


@router.post("/answer")
async def exam_answer(payload: ExamAnswerRequest, user: dict = Depends(get_current_user)):
    client_keys = [GatewayKey(provider=k.provider, api_key=k.api_key) for k in payload.keys]
    result, chunks = await generate_exam_answer(
        user_id=user["id"],
        topic=payload.topic,
        marks=payload.marks,
        subject=payload.subject,
        document_ids=payload.document_ids,
        client_keys=client_keys,
    )
    return {
        "topic": payload.topic,
        "marks": payload.marks,
        "answer": result.reply,
        "sections": parse_sections(result.reply),
        "format_version": FORMAT_VERSION,
        "provider": result.provider,
        "model": result.model,
        "latency_ms": result.latency_ms,
        "citations": [
            {
                "document_id": c.document_id,
                "filename": c.filename,
                "page_number": c.page_number,
                "snippet": c.content[:180],
            }
            for c in chunks
        ],
    }

