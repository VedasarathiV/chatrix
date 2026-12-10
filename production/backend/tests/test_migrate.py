"""Migration runner: statement splitting (no DB) + fresh-database apply."""

import os
from urllib.parse import urlparse, urlunparse

import asyncpg
import pytest

from app.db.migrate import apply_migrations, split_statements


def test_split_statements_ignores_comments_and_quoted_semicolons():
    sql = """-- leading comment;
CREATE TABLE t (a TEXT DEFAULT 'x;y', b TEXT DEFAULT 'it''s');
INSERT INTO t VALUES ('a;b'); -- trailing comment;
"""
    stmts = split_statements(sql)
    assert len(stmts) == 2
    assert stmts[0].startswith("CREATE TABLE")
    assert stmts[1].startswith("INSERT INTO")


def test_split_statements_handles_empty_input():
    assert split_statements("") == []
    assert split_statements("-- only a comment\n") == []


def _maintenance_dsn() -> str | None:
    dsn = os.environ.get("DATABASE_URL", "")
    if not dsn:
        return None
    parts = urlparse(dsn)
    if not parts.path or parts.path == "/":
        return None
    return urlunparse(parts._replace(path="/postgres"))


@pytest.mark.asyncio
async def test_apply_migrations_on_fresh_database():
    base = os.environ.get("DATABASE_URL", "")
    if not base:
        pytest.skip("DATABASE_URL not set")
    maint = _maintenance_dsn()
    assert maint, "Could not derive maintenance DSN"

    probe = "chatrix_migrate_probe"
    admin = await asyncpg.connect(dsn=maint)
    try:
        await admin.execute(f'DROP DATABASE IF EXISTS "{probe}"')
        await admin.execute(f'CREATE DATABASE "{probe}"')
    finally:
        await admin.close()

    parts = urlparse(base)
    probe_dsn = urlunparse(parts._replace(path=f"/{probe}"))
    try:
        first = await apply_migrations(probe_dsn)
        assert len(first) == 5
        assert first[0].startswith("001_") and first[-1].startswith("005_")

        second = await apply_migrations(probe_dsn)
        assert second == []

        conn = await asyncpg.connect(dsn=probe_dsn)
        try:
            count = await conn.fetchval("SELECT COUNT(*) FROM schema_migrations")
            assert count == 5
            await conn.fetchval("SELECT COUNT(*) FROM users")
            await conn.fetchval("SELECT COUNT(*) FROM document_chunks")
            await conn.fetchval("SELECT COUNT(*) FROM quiz_attempts")
            await conn.fetchval("SELECT COUNT(*) FROM conversation_shares")
            await conn.fetchval("SELECT COUNT(*) FROM user_daily_usage")
        finally:
            await conn.close()
    finally:
        admin = await asyncpg.connect(dsn=maint)
        try:
            await admin.execute(f'DROP DATABASE IF EXISTS "{probe}"')
        finally:
            await admin.close()
