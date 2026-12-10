# Chatrix Academic AI Backend (`production/backend`)

FastAPI + PostgreSQL (`pgvector`) backend for the Chatrix Student Academic Assistant.

## Structure
- `app/core/`: Settings (`config.py`), PBKDF2-SHA256 + JWT auth (`security.py`), sliding-window `rate_limit.py`.
- `app/db/`: `asyncpg` connection pool (`session.py`) and ordered SQL migrations (`migrations/001_*.sql` .. `003_*.sql`).
- `app/services/`:
  - `prompts.py`: Versioned prompt registry (`study`, `exam`, `code`, `math`, `general`).
  - `llm_gateway.py`: Provider-independent 7-provider auto-failover + SSE streaming.
  - `orchestrator.py`: Intent detection, context window management, RAG injection, DB persistence.
  - `doc_parser.py` & `rag.py`: PDF/DOCX/PPTX/TXT extraction, page-aware chunking, hybrid `pgvector` + `tsvector` retrieval.
  - `exam_engine.py`, `quiz_engine.py`, `learning_engine.py`, `math_engine.py`, `research.py`.
- `app/api/v1/`: Versioned REST + SSE endpoints (`/auth`, `/conversations`, `/chat`, `/documents`, `/exam`, `/quizzes`, `/learning`, `/memory`, `/math`, `/research`, `/capabilities`, `/admin`).

## Quickstart
```bash
cp .env.example .env
# Set DATABASE_URL, JWT_SECRET, and optional provider keys
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
PYTHONPATH=. .venv/bin/python -m app.db.migrate
PYTHONPATH=. .venv/bin/uvicorn app.main:app --reload --port 8000
```

Migrations in `app/db/migrations/` apply in filename order and are idempotent. The Docker image and Fly release step run `python -m app.db.migrate` automatically; on Vercel run it once manually with the production `DATABASE_URL`.

## Configuration

Required: `DATABASE_URL` (PostgreSQL + pgvector), `JWT_SECRET`. All provider keys, OAuth, and web-search keys are optional — the API degrades gracefully (BYOK per request, Wikipedia web fallback, OAuth disabled) when they are empty. Never deploy with the `dev-insecure-secret` default.

## Shared state & scaling

Rate limits and live-stream stop flags use Redis when `REDIS_URL` is set (sliding-window counters, 10-minute stream keys) and process-local memory otherwise. Set `REDIS_URL` for any multi-instance deployment; compose already wires it. If Redis is unreachable the API fails open to memory rather than erroring. `GET /api/v1/capabilities` reports the active backend as `shared_state_backend`.

## CI

`.github/workflows/backend.yml` runs on backend/key-router/compose changes: pytest against PostgreSQL + pgvector and Redis services (migrations applied via `python -m app.db.migrate`), the key-router node tests, and a `docker compose config` validation with dummy secrets.

## Answer format (v2)

Every assistant answer (`/chat`, `/chat/stream`, `/exam/answer`, `/learning/lesson`) returns cleaned Markdown plus structure:

- `reply` / `answer` / `lesson`: Markdown using `## Section` headings from the intent contract (`app/services/answer_format.py`), with prompt/RAG artifacts stripped and fences closed.
- `sections`: `[{heading, body}]` parsed from the same text for section-by-section rendering.
- `format_version`: `"2.0.0"`. Casual greetings stay plain 1-2 sentence replies with a single `Answer` section.
- Streaming sends live `delta` events, then one final `formatted` event with the cleaned `reply` + `sections` so clients can swap it in.

## Chat options

- `POST /api/v1/chat/regenerate` (`conversation_id` + optional overrides): fresh assistant reply to the last user message, same `ChatResponse` shape.
- Stop streaming two ways: `POST /api/v1/chat/stream/stop` (`stream_id` from the first SSE `conversation` event) or close the connection; partial replies are saved and the final `persisted` event carries `stopped: true`.
- `POST /api/v1/conversations/{id}/share` creates an idempotent public link, `GET /api/v1/shared/{token}` reads it without auth, `DELETE .../share` revokes it.
- `GET /api/v1/conversations/{id}/export?format=markdown|json` downloads the conversation (Markdown as an attachment).

## Voice & vision

- `POST /api/v1/chat/transcribe` (multipart `file` + optional `api_key` form field): transcribes up to 25 MB of audio with Groq Whisper and returns `{text, model, provider}`. The client sends the text to `/chat` next. Uses server `GROQ_API_KEY` or the caller's BYOK key; counts toward the daily hosted limit unless a caller key is used.
- `POST /api/v1/chat` and `/api/v1/chat/stream` accept `images: [...]` (up to 4, each an `https://` URL or `data:image/*;base64` payload, ~5 MB max). With `task: "auto"` the request routes to a vision-capable model and skips providers without one; an explicit task or model choice is respected.
- Read-aloud needs no backend: use the browser's built-in `speechSynthesis` on the returned `reply`/`sections`.
- `GET /api/v1/capabilities` advertises `voice_transcription`, `vision_input`, and `supported_audio`.

## Web search grounding

- Chat with `task: "web"` (`/chat`, `/chat/stream`, `/chat/regenerate`) grounds the answer in live web results: the model gets a `<web_result>` context block, the reply gains a `## Sources` section with clickable links, and the response carries structured `web_sources[]` (also in the stream `formatted` event).
- `POST /api/v1/research/web` (`query`, `limit`) returns raw results as `{provider, results[]}`.
- Provider chain: `TAVILY_API_KEY` -> `BRAVE_API_KEY` -> Wikipedia (no key, always available). Set either key in `.env` for premium results; without keys the service still works via Wikipedia.
- `GET /api/v1/capabilities` advertises `web_search` and `web_premium_keys`.

## Account self-service

- `GET /api/v1/usage` returns the hosted quota meter: `daily_limit`, `used_today`, `remaining_today`, `tokens_today`, plus a 14-day `history[]`. Show "N left today" in the client; chats sent with the caller's own keys never consume quota.
- `GET /api/v1/account/export` downloads everything the user owns as `chatrix-my-data.json` (profile, conversations + messages, documents + chunks, quizzes + attempts, learning data, memory, usage, share links). Password hashes and provider keys are never included.
- `DELETE /api/v1/account` (`password` + `confirmation: "DELETE"`) permanently deletes the user and, via `ON DELETE CASCADE`, all owned data. Audit rows keep a NULL user.

## Run Tests
```bash
.venv/bin/pip install -r requirements-dev.txt
PYTHONPATH=. .venv/bin/pytest -v
```
`test_answer_format.py` needs no database. The remaining suites need PostgreSQL with `pgvector` and `DATABASE_URL` set, with `app/db/migrations/001_*.sql` .. `004_*.sql` applied in order.

## Docker
```bash
docker build -t chatrix-backend .
docker run -p 8000:8000 --env-file .env chatrix-backend
```

