"""Shared state: Redis paths (fakeredis) + memory fallback. No database needed."""

import uuid

import pytest
from fakeredis.aioredis import FakeRedis
from fastapi import HTTPException
from fastapi.testclient import TestClient
from starlette.requests import Request

from app.core.rate_limit import rate_limit
from app.main import app
from app.services.stream_registry import (
    clear_stream,
    is_stream_stopped,
    new_stream_id,
    request_stream_stop,
)


def _request(path):
    return Request(
        {
            "type": "http",
            "method": "GET",
            "path": path,
            "headers": [],
            "client": ("127.0.0.1", 12345),
        }
    )


@pytest.mark.asyncio
async def test_rate_limit_redis_path_enforces_quota(monkeypatch):
    fake = FakeRedis()
    monkeypatch.setattr("app.core.rate_limit.get_redis", lambda: fake)
    dep = rate_limit(max_requests=2, window_seconds=60)
    req = _request(f"/redis-rl-{uuid.uuid4().hex[:6]}")
    await dep(req)
    await dep(req)
    with pytest.raises(HTTPException) as exc_info:
        await dep(req)
    assert exc_info.value.status_code == 429


@pytest.mark.asyncio
async def test_rate_limit_fails_open_when_redis_down(monkeypatch):
    class Broken:
        def pipeline(self):
            raise ConnectionError("redis down")

    monkeypatch.setattr("app.core.rate_limit.get_redis", lambda: Broken())
    dep = rate_limit(max_requests=2, window_seconds=60)
    req = _request(f"/broken-rl-{uuid.uuid4().hex[:6]}")
    await dep(req)
    await dep(req)
    with pytest.raises(HTTPException):
        await dep(req)


@pytest.mark.asyncio
async def test_stream_registry_redis_path(monkeypatch):
    fake = FakeRedis()
    monkeypatch.setattr("app.services.stream_registry.get_redis", lambda: fake)
    sid = await new_stream_id()
    try:
        assert await is_stream_stopped(sid) is False
        assert await request_stream_stop(sid) is True
        assert await is_stream_stopped(sid) is True
        assert await request_stream_stop("missing-stream-id") is False
    finally:
        await clear_stream(sid)
    assert await request_stream_stop(sid) is False


@pytest.mark.asyncio
async def test_stream_registry_memory_fallback(monkeypatch):
    monkeypatch.setattr("app.services.stream_registry.get_redis", lambda: None)
    sid = await new_stream_id()
    try:
        assert await is_stream_stopped(sid) is False
        assert await request_stream_stop(sid) is True
    finally:
        await clear_stream(sid)


def test_capabilities_reports_shared_state_backend():
    with TestClient(app) as client:
        body = client.get("/api/v1/capabilities").json()
        assert body["shared_state_backend"] in ("memory", "redis")
