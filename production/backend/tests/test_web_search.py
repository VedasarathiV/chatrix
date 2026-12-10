"""Web search grounding: parsers, fallback chain, chat + research wiring."""

import uuid

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import llm_gateway
from app.services.web_search import (
    WebResult,
    format_web_context,
    parse_brave,
    parse_tavily,
    parse_wikipedia_opensearch,
    web_search,
)


def _register(client, prefix):
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.edu"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPassword123!", "full_name": f"{prefix} User"},
    )
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_parsers_extract_results_and_tolerate_garbage():
    tav = parse_tavily({"results": [{"title": "T", "url": "https://t.example", "content": "snippet here"}]})
    assert tav[0].url == "https://t.example" and tav[0].source == "tavily"
    assert parse_tavily({}) == [] and parse_tavily({"results": [{"title": "no url"}]}) == []

    brv = parse_brave({"web": {"results": [{"title": "B", "url": "https://b.example", "description": "d"}]}})
    assert brv[0].source == "brave"
    assert parse_brave({}) == []

    wiki = parse_wikipedia_opensearch(["q", ["Python"], ["A language."], ["https://en.wikipedia.org/wiki/Python"]])
    assert wiki[0].title == "Python" and wiki[0].source == "wikipedia"
    assert parse_wikipedia_opensearch([]) == []
    assert parse_wikipedia_opensearch({}) == []


def test_fallback_chain_prefers_tavily_then_brave_then_wikipedia(monkeypatch):
    async def fake_tavily(query, limit, key):
        return [WebResult(title="T", url="https://t.example", snippet="s", source="tavily")]

    async def fake_brave(query, limit, key):
        return [WebResult(title="B", url="https://b.example", snippet="s", source="brave")]

    async def fake_wiki(query, limit):
        return [WebResult(title="W", url="https://w.example", snippet="s", source="wikipedia")]

    monkeypatch.setattr("app.services.web_search.search_tavily", fake_tavily)
    monkeypatch.setattr("app.services.web_search.search_brave", fake_brave)
    monkeypatch.setattr("app.services.web_search.search_wikipedia", fake_wiki)

    import asyncio

    results, provider = asyncio.run(web_search("q", tavily_key="tv", brave_key="br"))
    assert provider == "tavily"

    async def failing_tavily(query, limit, key):
        raise RuntimeError("down")

    async def empty_brave(query, limit, key):
        return []

    monkeypatch.setattr("app.services.web_search.search_tavily", failing_tavily)
    results, provider = asyncio.run(web_search("q", tavily_key="tv", brave_key="br"))
    assert provider == "brave"

    monkeypatch.setattr("app.services.web_search.search_brave", empty_brave)
    results, provider = asyncio.run(web_search("q", tavily_key="tv", brave_key="br"))
    assert provider == "wikipedia" and results[0].title == "W"

    # No keys at all -> straight to Wikipedia, never crashes
    results, provider = asyncio.run(web_search("q"))
    assert provider == "wikipedia"


def test_format_web_context_builds_grounding_block():
    assert format_web_context([]) == ""
    block = format_web_context([WebResult(title="T", url="https://t.example", snippet="fact", source="tavily")])
    assert '<web_result index="1"' in block
    assert "https://t.example" in block
    assert "Cite inline" in block


def test_research_web_endpoint(monkeypatch):
    async def fake_search(query, limit=5, tavily_key="", brave_key=""):
        return [WebResult(title="T", url="https://t.example", snippet="fact", source="tavily")], "tavily"

    monkeypatch.setattr("app.api.v1.stem_research.web_search", fake_search)
    with TestClient(app) as client:
        headers = _register(client, "webres")
        r = client.post("/api/v1/research/web", headers=headers, json={"query": "latest python release"})
        assert r.status_code == 200
        assert r.json()["provider"] == "tavily"
        assert r.json()["results"][0]["url"] == "https://t.example"
        assert client.post("/api/v1/research/web", headers=headers, json={"query": "x"}).status_code == 422


def test_chat_web_task_grounds_and_cites(monkeypatch):
    seen = {}

    async def fake_search(query, limit=5, tavily_key="", brave_key=""):
        return [WebResult(title="Python 3.14", url="https://py.example/314", snippet="faster", source="tavily")], "tavily"

    async def fake_complete(**kwargs):
        seen.update(kwargs)
        return llm_gateway.CompletionResult(
            reply="## Direct Answer\n3.14 is out.", provider="Groq", model="m", swaps=0, latency_ms=10, tokens_used=5
        )

    monkeypatch.setattr("app.api.v1.chat.web_search", fake_search)
    monkeypatch.setattr("app.api.v1.chat.complete_chat", fake_complete)
    with TestClient(app) as client:
        headers = _register(client, "webchat")
        r = client.post("/api/v1/chat", headers=headers, json={"message": "latest python?", "task": "web"})
        assert r.status_code == 200
        body = r.json()
        assert seen["task"] == "web"
        assert "<web_result" in seen["messages"][-1]["content"]
        assert "## Sources" in body["reply"]
        assert "[Python 3.14](https://py.example/314)" in body["reply"]
        assert body["web_sources"][0]["url"] == "https://py.example/314"


def test_capabilities_advertises_web_search():
    with TestClient(app) as client:
        body = client.get("/api/v1/capabilities").json()
        assert body["web_search"] is True
        assert body["web_premium_keys"] is False
