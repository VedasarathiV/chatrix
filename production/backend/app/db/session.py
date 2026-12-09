import asyncpg
from fastapi import HTTPException, status

from app.core.config import get_settings

_pool: asyncpg.Pool | None = None


async def init_db_pool() -> asyncpg.Pool | None:
    global _pool
    settings = get_settings()
    if not settings.database_url:
        return None
    if _pool is None:
        _pool = await asyncpg.create_pool(
            dsn=settings.database_url,
            min_size=1,
            max_size=10,
            command_timeout=30,
        )
    return _pool


async def close_db_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


def get_pool() -> asyncpg.Pool:
    if _pool is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is not configured.",
        )
    return _pool

