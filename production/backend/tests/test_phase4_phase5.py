import uuid
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from starlette.requests import Request

from app.core.rate_limit import rate_limit
from app.main import app
from app.services import llm_gateway


def test_capabilities_math_research_and_admin_rbac(monkeypatch):
    suffix = uuid.uuid4().hex[:8]
    email = f"stem_{suffix}@example.edu"

    with TestClient(app) as client:
        # 1. Capabilities
        cap = client.get("/api/v1/capabilities")
        assert cap.status_code == 200
        assert cap.json()["deterministic_math"] is True
        assert "pdf" in cap.json()["supported_documents"]

        # Register student
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": "StrongPassword123!", "full_name": "STEM Student"},
        )
        assert reg.status_code == 201
        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

        # 2. Deterministic math & injection rejection
        m1 = client.post("/api/v1/math/evaluate", headers=headers, json={"expression": "sqrt(144) + comb(5, 2) * 3"})
        assert m1.status_code == 200
        assert m1.json()["result"] == 42.0

        m_bad = client.post("/api/v1/math/evaluate", headers=headers, json={"expression": "__import__('os').system('ls')"})
        assert m_bad.status_code == 400

        q1 = client.post("/api/v1/math/quadratic", headers=headers, json={"a": 1, "b": -5, "c": 6})
        assert q1.status_code == 200
        assert q1.json()["roots"] == [3.0, 2.0]

        # 3. Research search & summarize
        async def fake_openalex(query: str, limit: int = 5):
            return [
                {
                    "title": "Attention Is All You Need",
                    "year": 2017,
                    "cited_by_count": 100000,
                    "authors": ["Ashish Vaswani"],
                    "url": "https://arxiv.org/abs/1706.03762",
                }
            ]

        async def fake_complete(**kwargs):
            return llm_gateway.CompletionResult(
                reply="Transformers replace recurrence with self-attention (https://arxiv.org/abs/1706.03762).",
                provider="Groq",
                model="llama-3.3-70b-versatile",
                swaps=0,
                latency_ms=30,
            )

        monkeypatch.setattr("app.api.v1.stem_research.search_openalex_papers", fake_openalex)
        monkeypatch.setattr("app.api.v1.stem_research.complete_chat", fake_complete)

        rs = client.post("/api/v1/research/search", headers=headers, json={"query": "transformer attention"})
        assert rs.status_code == 200
        assert rs.json()["results"][0]["title"] == "Attention Is All You Need"

        rsum = client.post("/api/v1/research/summarize", headers=headers, json={"query": "transformer attention"})
        assert rsum.status_code == 200
        assert "self-attention" in rsum.json()["summary"]

        # 4. Student cannot access admin metrics (403 Forbidden)
        adm = client.get("/api/v1/admin/metrics", headers=headers)
        assert adm.status_code == 403


@pytest.mark.asyncio
async def test_rate_limiter_enforces_429():
    dep = rate_limit(max_requests=2, window_seconds=60)
    scope = {
        "type": "http",
        "method": "GET",
        "path": f"/test-rl-{uuid.uuid4().hex[:6]}",
        "headers": [],
        "client": ("127.0.0.1", 12345),
    }
    req = Request(scope)
    await dep(req)
    await dep(req)
    with pytest.raises(HTTPException) as exc_info:
        await dep(req)
    assert exc_info.value.status_code == 429

