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
PYTHONPATH=. .venv/bin/uvicorn app.main:app --reload --port 8000
```

## Run Tests
```bash
PYTHONPATH=. .venv/bin/pytest -v
```

## Docker
```bash
docker build -t chatrix-backend .
docker run -p 8000:8000 --env-file .env chatrix-backend
```

