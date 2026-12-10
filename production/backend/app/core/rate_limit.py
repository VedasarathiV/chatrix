import secrets
import time
from collections import defaultdict, deque
from fastapi import HTTPException, Request, status

from app.core.shared_state import get_redis

_buckets: dict[str, deque[float]] = defaultdict(deque)


def _allow_memory(key: str, max_requests: int, window_seconds: int) -> bool:
    now = time.monotonic()
    q = _buckets[key]
    while q and now - q[0] > window_seconds:
        q.popleft()
    if len(q) >= max_requests:
        return False
    q.append(now)
    return True


async def _allow_redis(client, key: str, max_requests: int, window_seconds: int) -> bool:
    now = time.time()
    member = f"{now}:{secrets.token_hex(4)}"
    async with client.pipeline() as pipe:
        pipe.zremrangebyscore(key, 0, now - window_seconds)
        pipe.zadd(key, {member: now})
        pipe.zcard(key)
        pipe.expire(key, window_seconds + 5)
        _, _, count, _ = await pipe.execute()
    return int(count) <= max_requests


def rate_limit(max_requests: int = 60, window_seconds: int = 60):
    async def dependency(request: Request):
        ip = request.client.host if request.client else "unknown"
        key = f"rl:{request.url.path}:{ip}"
        client = get_redis()
        if client is None:
            allowed = _allow_memory(key, max_requests, window_seconds)
        else:
            try:
                allowed = await _allow_redis(client, key, max_requests, window_seconds)
            except Exception:
                allowed = _allow_memory(key, max_requests, window_seconds)  # fail open
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait before retrying.",
            )

    return dependency
