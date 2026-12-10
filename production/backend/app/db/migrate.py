"""Apply ordered SQL migrations. Idempotent; safe to run on every start."""

import asyncio
import pathlib

import asyncpg

from app.core.config import get_settings

MIGRATIONS_DIR = pathlib.Path(__file__).parent / "migrations"


def split_statements(sql: str) -> list[str]:
    """Split SQL text on semicolons, ignoring `;` inside strings/comments."""
    statements: list[str] = []
    buf: list[str] = []
    in_string: str | None = None
    in_line_comment = False
    i = 0
    while i < len(sql):
        ch = sql[i]
        nxt = sql[i + 1] if i + 1 < len(sql) else ""
        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
                buf.append(ch)
            i += 1
            continue
        if in_string:
            buf.append(ch)
            if ch == in_string:
                if nxt == in_string:  # escaped quote ''
                    buf.append(nxt)
                    i += 1
                else:
                    in_string = None
            i += 1
            continue
        if ch == "-" and nxt == "-":
            in_line_comment = True
            i += 2
            continue
        if ch in ("'", '"'):
            in_string = ch
            buf.append(ch)
            i += 1
            continue
        if ch == ";":
            chunk = "".join(buf).strip()
            if chunk:
                statements.append(chunk)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)
    return statements


async def apply_migrations(dsn: str) -> list[str]:
    """Apply pending migrations in filename order. Returns applied versions."""
    files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    applied: list[str] = []
    conn = await asyncpg.connect(dsn=dsn)
    try:
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
              version TEXT PRIMARY KEY,
              applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        done = {r["version"] for r in await conn.fetch("SELECT version FROM schema_migrations")}
        for path in files:
            version = path.stem
            if version in done:
                continue
            statements = split_statements(path.read_text(encoding="utf-8"))
            async with conn.transaction():
                for stmt in statements:
                    await conn.execute(stmt)
                await conn.execute(
                    "INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING",
                    version,
                )
            applied.append(version)
    finally:
        await conn.close()
    return applied


def main() -> None:
    settings = get_settings()
    if not settings.database_url:
        raise SystemExit("DATABASE_URL is not set; cannot apply migrations.")
    applied = asyncio.run(apply_migrations(settings.database_url))
    if applied:
        print(f"Applied migrations: {', '.join(applied)}")
    else:
        print("Database already up to date.")


if __name__ == "__main__":
    main()
