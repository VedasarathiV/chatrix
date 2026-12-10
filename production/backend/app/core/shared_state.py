"""Shared runtime state: Redis when REDIS_URL is set, in-memory otherwise.

Rate limiting and live-stream stop flags must agree across instances in a
multi-instance deployment. Point REDIS_URL at Redis for that; leave it empty
for single-instance/dev, which uses process-local memory.
"""

from __future__ import annotations

import redis.asyncio as redis

from app.core.config import get_settings

_client: redis.Redis | None = None
_client_dsn: str | None = None


def get_redis() -> redis.Redis | None:
    """Return the shared Redis client, or None for in-memory mode."""
    global _client, _client_dsn
    dsn = get_settings().redis_url.strip()
    if not dsn:
        return None
    if _client is None or _client_dsn != dsn:
        _client = redis.from_url(dsn, socket_timeout=2.0, socket_connect_timeout=2.0)
        _client_dsn = dsn
    return _client


def backend_name() -> str:
    return "redis" if get_settings().redis_url.strip() else "memory"


async def close_redis() -> None:
    global _client, _client_dsn
    if _client is not None:
        try:
            await _client.aclose()
        except Exception:
            pass
        _client = None
        _client_dsn = None
