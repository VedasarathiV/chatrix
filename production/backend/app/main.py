from contextlib import asynccontextmanager
from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import account, admin, auth, chat, conversations, documents, exam, learning, memory, quizzes, stem_research
from app.core.config import get_settings
from app.core.shared_state import close_redis
from app.db.session import close_db_pool, init_db_pool


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_db_pool()
    yield
    await close_db_pool()
    await close_redis()


settings = get_settings()
app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

v1_router = APIRouter(prefix="/api/v1")
v1_router.include_router(auth.router)
v1_router.include_router(account.router)
v1_router.include_router(conversations.router)
v1_router.include_router(conversations.public_router)
v1_router.include_router(chat.router)
v1_router.include_router(documents.router)
v1_router.include_router(exam.router)
v1_router.include_router(quizzes.router)
v1_router.include_router(learning.router)
v1_router.include_router(memory.router)
v1_router.include_router(stem_research.router)
v1_router.include_router(admin.router)
app.include_router(v1_router)


@app.get("/health")
async def health():
    return {"ok": True, "service": "chatrix-backend", "version": "1.0.0"}

