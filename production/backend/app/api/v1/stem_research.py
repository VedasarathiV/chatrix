from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.security import get_current_user
from app.schemas.v1 import KeyInput
from app.services.llm_gateway import GatewayKey, build_key_pool, complete_chat
from app.services.math_engine import evaluate_math_expression, solve_quadratic
from app.services.research import search_openalex_papers

router = APIRouter(tags=["stem-research"])


class MathEvalRequest(BaseModel):
    expression: str = Field(..., min_length=1, max_length=200)


class QuadraticRequest(BaseModel):
    a: float
    b: float
    c: float


class ResearchSearchRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)
    limit: int = Field(default=5, ge=1, le=10)


class ResearchSummarizeRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)
    keys: list[KeyInput] = []


@router.post("/math/evaluate")
async def math_evaluate(payload: MathEvalRequest, _: dict = Depends(get_current_user)):
    try:
        return evaluate_math_expression(payload.expression)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/math/quadratic")
async def math_quadratic(payload: QuadraticRequest, _: dict = Depends(get_current_user)):
    try:
        return solve_quadratic(payload.a, payload.b, payload.c)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/research/search")
async def research_search(payload: ResearchSearchRequest, _: dict = Depends(get_current_user)):
    papers = await search_openalex_papers(payload.query, limit=payload.limit)
    return {"query": payload.query, "source": "OpenAlex", "results": papers}


@router.post("/research/summarize")
async def research_summarize(payload: ResearchSummarizeRequest, _: dict = Depends(get_current_user)):
    papers = await search_openalex_papers(payload.query, limit=5)
    if not papers:
        return {"query": payload.query, "summary": "No verified papers found for this query.", "sources": []}
    context = "\n".join(
        f"- {p['title']} ({p['year']}) by {', '.join(p['authors'])} [URL: {p['url']}]" for p in papers
    )
    client_keys = [GatewayKey(provider=k.provider, api_key=k.api_key) for k in payload.keys]
    result = await complete_chat(
        messages=[
            {
                "role": "system",
                "content": "Summarize these verified academic papers concisely with real URLs. Never invent extra citations.",
            },
            {"role": "user", "content": f"Topic: {payload.query}\n\nVerified papers:\n{context}"},
        ],
        task="study",
        temperature=0.3,
        max_tokens=1000,
        client_keys=client_keys,
    )
    return {"query": payload.query, "summary": result.reply, "sources": papers}


@router.get("/capabilities")
async def capabilities():
    settings = get_settings()
    pool = build_key_pool()
    return {
        "providers_configured": len(pool),
        "rag_pgvector": bool(settings.database_url),
        "embeddings_configured": bool(settings.gemini_api_key),
        "deterministic_math": True,
        "openalex_research": True,
        "supported_documents": ["pdf", "docx", "pptx", "txt", "md", "csv", "json"],
    }

