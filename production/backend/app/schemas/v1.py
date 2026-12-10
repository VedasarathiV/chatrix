from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)
    department: str = ""
    semester: str = ""


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ConversationCreate(BaseModel):
    title: str = Field(default="New Study Chat", max_length=200)
    subject: str = Field(default="", max_length=120)


class ConversationUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    subject: str | None = Field(default=None, max_length=120)
    is_bookmarked: bool | None = None


class ConversationOut(BaseModel):
    id: str
    title: str
    subject: str
    is_bookmarked: bool
    created_at: datetime
    updated_at: datetime


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: Literal["system", "user", "assistant"]
    content: str
    provider: str = ""
    model: str = ""
    tokens_used: int = 0
    latency_ms: int = 0
    feedback_score: int | None = None
    created_at: datetime


class ConversationDetail(ConversationOut):
    messages: list[MessageOut] = []


class KeyInput(BaseModel):
    provider: Literal[
        "groq",
        "gemini",
        "cerebras",
        "openrouter",
        "mistral",
        "nvidia",
        "huggingface",
        "cohere",
        "zhipu",
        "opencode",
        "requesty",
        "sealion",
        "navyai",
        "longcat",
        "orcarouter",
        "custom",
    ]
    api_key: str = Field(..., min_length=8)
    base_url: str | None = None
    model: str | None = None


class ChatRequest(BaseModel):
    conversation_id: str | None = None
    message: str = Field(..., min_length=1, max_length=16000)
    task: Literal["auto", "study", "code", "exam", "math", "reasoning", "fast", "web"] = "auto"
    explanation_style: Literal["simple", "academic", "exam", "technical", "revision"] = "academic"
    temperature: float = Field(default=0.4, ge=0.0, le=1.5)
    max_tokens: int = Field(default=1400, ge=128, le=4096)
    system_prompt: str = ""
    use_rag: bool = False
    document_ids: list[str] = []
    images: list[str] = []
    keys: list[KeyInput] = []


class CitationOut(BaseModel):
    document_id: str
    filename: str
    page_number: int
    snippet: str


class AnswerSectionOut(BaseModel):
    heading: str
    body: str


class WebSourceOut(BaseModel):
    title: str
    url: str
    snippet: str = ""
    source: str = ""


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    intent: str
    reply: str
    provider: str
    model: str
    swaps: int
    latency_ms: int
    citations: list[CitationOut] = []
    web_sources: list[WebSourceOut] = []
    format_version: str = "2.0.0"
    sections: list[AnswerSectionOut] = []


class RegenerateRequest(BaseModel):
    conversation_id: str
    task: Literal["auto", "study", "code", "exam", "math", "reasoning", "fast", "web"] = "auto"
    explanation_style: Literal["simple", "academic", "exam", "technical", "revision"] = "academic"
    temperature: float = Field(default=0.4, ge=0.0, le=1.5)
    max_tokens: int = Field(default=1400, ge=128, le=4096)
    system_prompt: str = ""
    keys: list[KeyInput] = []


class StreamStopRequest(BaseModel):
    stream_id: str = Field(..., min_length=8, max_length=64)


class ConversationShareOut(BaseModel):
    share_token: str
    conversation_id: str
    created_at: datetime


class FeedbackRequest(BaseModel):
    score: Literal[-1, 1]


class MessageEditRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=16000)

