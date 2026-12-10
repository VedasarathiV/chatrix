"""Live-stream stop registry: Redis when configured, in-memory otherwise."""

from __future__ import annotations

import secrets

from app.core.shared_state import get_redis

PREFIX = "chatrix:stream:"
TTL_SECONDS = 600

_active: dict[str, bool] = {}


async def new_stream_id() -> str:
    stream_id = secrets.token_urlsafe(16)
    client = get_redis()
    if client is None:
        _active[stream_id] = False
        return stream_id
    try:
        await client.set(f"{PREFIX}{stream_id}", "0", ex=TTL_SECONDS, nx=True)
        return stream_id
    except Exception:
        _active[stream_id] = False
        return stream_id


async def request_stream_stop(stream_id: str) -> bool:
    """Flag a live stream as stopped. False when unknown or already finished."""
    client = get_redis()
    if client is None:
        if stream_id not in _active:
            return False
        _active[stream_id] = True
        return True
    try:
        key = f"{PREFIX}{stream_id}"
        if await client.get(key) is None:
            return False
        await client.set(key, "1", keepttl=True)
        return True
    except Exception:
        if stream_id not in _active:
            return False
        _active[stream_id] = True
        return True


async def is_stream_stopped(stream_id: str) -> bool:
    client = get_redis()
    if client is not None:
        try:
            return (await client.get(f"{PREFIX}{stream_id}")) in ("1", b"1")
        except Exception:
            pass
    return _active.get(stream_id, False)


async def clear_stream(stream_id: str) -> None:
    _active.pop(stream_id, None)
    client = get_redis()
    if client is not None:
        try:
            await client.delete(f"{PREFIX}{stream_id}")
        except Exception:
            pass
