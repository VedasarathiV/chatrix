import json
import time
from collections import defaultdict
from dataclasses import dataclass
from typing import Any, AsyncIterator

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings

PROVIDER_CONFIG: dict[str, dict[str, Any]] = {
    "groq": {
        "label": "Groq",
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "models": {
            "auto": "llama-3.3-70b-versatile",
            "study": "llama-3.3-70b-versatile",
            "exam": "llama-3.3-70b-versatile",
            "code": "llama-3.3-70b-versatile",
            "math": "openai/gpt-oss-120b",
            "reasoning": "openai/gpt-oss-120b",
            "fast": "llama-3.1-8b-instant",
        },
    },
    "gemini": {
        "label": "Google Gemini",
        "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "models": {
            "auto": "gemini-2.5-flash",
            "study": "gemini-2.5-flash",
            "exam": "gemini-2.5-flash",
            "code": "gemini-2.5-flash",
            "math": "gemini-2.5-pro",
            "reasoning": "gemini-2.5-pro",
            "fast": "gemini-2.0-flash",
        },
    },
    "cerebras": {
        "label": "Cerebras",
        "url": "https://api.cerebras.ai/v1/chat/completions",
        "models": {
            "auto": "llama-3.3-70b",
            "study": "llama-3.3-70b",
            "exam": "llama-3.3-70b",
            "code": "llama-3.3-70b",
            "math": "llama-3.3-70b",
            "reasoning": "llama-3.3-70b",
            "fast": "llama3.1-8b",
        },
    },
    "openrouter": {
        "label": "OpenRouter",
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "models": {
            "auto": "google/gemma-4-31b-it:free",
            "study": "google/gemma-4-31b-it:free",
            "exam": "google/gemma-4-31b-it:free",
            "code": "nvidia/nemotron-3.5-super-vl:free",
            "math": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
            "reasoning": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
            "fast": "nvidia/nemotron-3.5-lightning:free",
        },
    },
    "mistral": {
        "label": "Mistral",
        "url": "https://api.mistral.ai/v1/chat/completions",
        "models": {
            "auto": "mistral-small-latest",
            "study": "mistral-small-latest",
            "exam": "mistral-small-latest",
            "code": "codestral-latest",
            "math": "mistral-small-latest",
            "reasoning": "mistral-small-latest",
            "fast": "mistral-small-latest",
        },
    },
    "nvidia": {
        "label": "NVIDIA NIM",
        "url": "https://integrate.api.nvidia.com/v1/chat/completions",
        "models": {
            "auto": "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "study": "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "exam": "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "code": "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "math": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
            "reasoning": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
            "fast": "nvidia/nemotron-3.5-lightning-30b-a3b",
        },
    },
    "huggingface": {
        "label": "HuggingFace Router",
        "url": "https://router.huggingface.co/v1/chat/completions",
        "models": {
            "auto": "Qwen/Qwen2.5-72B-Instruct",
            "study": "Qwen/Qwen2.5-72B-Instruct",
            "exam": "Qwen/Qwen2.5-72B-Instruct",
            "code": "Qwen/Qwen2.5-72B-Instruct",
            "math": "deepseek-ai/DeepSeek-R1",
            "reasoning": "deepseek-ai/DeepSeek-R1",
            "fast": "Qwen/Qwen2.5-72B-Instruct",
        },
    },
    "cohere": {
        "label": "Cohere",
        "url": "https://api.cohere.ai/compatibility/v1/chat/completions",
        "models": {
            "auto": "command-a-03-2025",
            "study": "command-a-03-2025",
            "exam": "command-a-03-2025",
            "code": "command-a-03-2025",
            "math": "command-a-03-2025",
            "reasoning": "command-a-03-2025",
            "fast": "command-r-08-2024",
        },
    },
    "zhipu": {
        "label": "Z.ai (Zhipu)",
        "url": "https://open.bigmodel.cn/api/paas/v4/chat/completions",
        "models": {
            "auto": "glm-4.5-flash",
            "study": "glm-4.5-flash",
            "exam": "glm-4.5-flash",
            "code": "glm-4.5-flash",
            "math": "glm-4.5-flash",
            "reasoning": "glm-4.5-flash",
            "fast": "glm-4.5-flash",
        },
    },
    "opencode": {
        "label": "OpenCode Zen",
        "url": "https://opencode.ai/zen/v1/chat/completions",
        "models": {
            "auto": "grok-code",
            "study": "grok-code",
            "exam": "grok-code",
            "code": "grok-code",
            "math": "grok-code",
            "reasoning": "grok-code",
            "fast": "grok-code",
        },
    },
    "requesty": {
        "label": "Requesty",
        "url": "https://router.requesty.ai/v1/chat/completions",
        "models": {
            "auto": "google/gemini-2.5-flash",
            "study": "google/gemini-2.5-flash",
            "exam": "google/gemini-2.5-flash",
            "code": "qwen/qwen-2.5-coder-32b-instruct",
            "math": "deepseek/deepseek-r1",
            "reasoning": "deepseek/deepseek-r1",
            "fast": "google/gemini-2.0-flash",
        },
    },
    "sealion": {
        "label": "SEA-LION",
        "url": "https://api.sea-lion.ai/v1/chat/completions",
        "models": {
            "auto": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
            "study": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
            "exam": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
            "code": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
            "math": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
            "reasoning": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
            "fast": "aisingapore/Gemma-SEA-LION-v3-9B-IT",
        },
    },
    "navyai": {
        "label": "NavyAI",
        "url": "https://api.navy/v1/chat/completions",
        "models": {
            "auto": "llama-3.3-70b-instruct",
            "study": "llama-3.3-70b-instruct",
            "exam": "llama-3.3-70b-instruct",
            "code": "llama-3.3-70b-instruct",
            "math": "llama-3.3-70b-instruct",
            "reasoning": "llama-3.3-70b-instruct",
            "fast": "llama-3.1-8b-instruct",
        },
    },
    "longcat": {
        "label": "LongCat",
        "url": "https://api.longcat.chat/openai/v1/chat/completions",
        "models": {
            "auto": "LongCat-Flash-Chat",
            "study": "LongCat-Flash-Chat",
            "exam": "LongCat-Flash-Chat",
            "code": "LongCat-Flash-Chat",
            "math": "LongCat-Flash-Thinking",
            "reasoning": "LongCat-Flash-Thinking",
            "fast": "LongCat-Flash-Chat",
        },
    },
    "orcarouter": {
        "label": "OrcaRouter",
        "url": "https://api.orcarouter.ai/v1/chat/completions",
        "models": {
            "auto": "orcarouter/free",
            "study": "orcarouter/free",
            "exam": "orcarouter/free",
            "code": "orcarouter/free",
            "math": "orcarouter/free",
            "reasoning": "orcarouter/free",
            "fast": "orcarouter/free",
        },
    },
    "cloudflare": {
        "label": "Cloudflare Workers AI",
        "url": "",
        "models": {
            "auto": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "study": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "exam": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "code": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "math": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
            "reasoning": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
            "fast": "@cf/meta/llama-3.1-8b-instruct-fast",
        },
    },
    "openai": {
        "label": "OpenAI (Paid BYOK)",
        "url": "https://api.openai.com/v1/chat/completions",
        "models": {
            "auto": "gpt-4o-mini",
            "study": "gpt-4.1",
            "exam": "gpt-4.1",
            "code": "gpt-4.1",
            "math": "o3-mini",
            "reasoning": "o3-mini",
            "fast": "gpt-4o-mini",
        },
    },
    "deepseek": {
        "label": "DeepSeek (Paid BYOK)",
        "url": "https://api.deepseek.com/v1/chat/completions",
        "models": {
            "auto": "deepseek-chat",
            "study": "deepseek-chat",
            "exam": "deepseek-chat",
            "code": "deepseek-chat",
            "math": "deepseek-reasoner",
            "reasoning": "deepseek-reasoner",
            "fast": "deepseek-chat",
        },
    },
    "xai": {
        "label": "xAI Grok (Paid BYOK)",
        "url": "https://api.x.ai/v1/chat/completions",
        "models": {
            "auto": "grok-3-mini",
            "study": "grok-3",
            "exam": "grok-3",
            "code": "grok-3",
            "math": "grok-3-mini",
            "reasoning": "grok-3-mini",
            "fast": "grok-3-mini",
        },
    },
    "together": {
        "label": "Together AI (BYOK)",
        "url": "https://api.together.xyz/v1/chat/completions",
        "models": {
            "auto": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
            "study": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
            "exam": "meta-llama/Llama-3.3-70B-Instruct-Turbo",
            "code": "Qwen/Qwen2.5-Coder-32B-Instruct",
            "math": "deepseek-ai/DeepSeek-R1",
            "reasoning": "deepseek-ai/DeepSeek-R1",
            "fast": "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo",
        },
    },
}

# Vision-capable model per provider. None = provider skipped when images are attached.
VISION_MODELS: dict[str, str | None] = {
    "groq": "meta-llama/llama-4-scout-17b-16e-instruct",
    "gemini": "gemini-2.5-flash",
    "cerebras": None,
    "openrouter": "google/gemma-3-27b-it:free",
    "mistral": "mistral-small-latest",
    "nvidia": "nvidia/nemotron-3.5-super-vl-120b-a12b",
    "huggingface": "Qwen/Qwen2.5-VL-72B-Instruct",
    "cohere": "command-a-vision-07-2025",
    "zhipu": "glm-4v-flash",
    "opencode": None,
    "requesty": "google/gemini-2.5-flash",
    "sealion": None,
    "navyai": None,
    "longcat": None,
    "orcarouter": None,
    "cloudflare": "@cf/meta/llama-3.2-11b-vision-instruct",
    "openai": "gpt-4o-mini",
    "deepseek": None,
    "xai": "grok-3",
    "together": "meta-llama/Llama-3.2-90B-Vision-Instruct-Turbo",
}

_model_usage: dict[str, int] = defaultdict(int)
_cooldown_until: dict[str, float] = {}


@dataclass
class GatewayKey:
    provider: str
    api_key: str
    base_url: str | None = None
    model: str | None = None


@dataclass
class CompletionResult:
    reply: str
    provider: str
    model: str
    swaps: int
    latency_ms: int
    tokens_used: int = 0


def build_key_pool(client_keys: list[GatewayKey] | None = None) -> list[GatewayKey]:
    pool: list[GatewayKey] = []
    if client_keys:
        for k in client_keys:
            if (k.provider == "custom" or k.provider in PROVIDER_CONFIG) and len(k.api_key.strip()) >= 8:
                pool.append(
                    GatewayKey(
                        provider=k.provider,
                        api_key=k.api_key.strip(),
                        base_url=k.base_url,
                        model=k.model,
                    )
                )

    settings = get_settings()
    env_sources = [
        ("groq", settings.groq_api_key),
        ("gemini", settings.gemini_api_key),
        ("cerebras", settings.cerebras_api_key),
        ("openrouter", settings.openrouter_api_key),
        ("mistral", settings.mistral_api_key),
        ("nvidia", settings.nvidia_api_key),
        ("huggingface", settings.hf_token),
        ("cohere", settings.cohere_api_key),
        ("zhipu", settings.zhipu_api_key),
        ("opencode", settings.opencode_api_key),
        ("requesty", settings.requesty_api_key),
        ("sealion", settings.sealion_api_key),
        ("navyai", settings.navy_api_key),
        ("longcat", settings.longcat_api_key),
        ("orcarouter", settings.orcarouter_api_key),
        ("cloudflare", settings.cloudflare_api_key),
    ]
    for provider, raw in env_sources:
        if not raw:
            continue
        for token in [s.strip() for s in raw.split(",") if s.strip()]:
            base_url = None
            if provider == "cloudflare":
                acct = settings.cloudflare_account_id.strip()
                if not acct:
                    continue
                base_url = f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/v1/chat/completions"
            pool.append(GatewayKey(provider=provider, api_key=token, base_url=base_url))
    return pool


def _resolve_target(entry: GatewayKey, task: str) -> tuple[str, str, str] | None:
    if entry.provider == "custom":
        base = (entry.base_url or "").strip().rstrip("/")
        if not base.startswith("https://"):
            return None
        url = base if base.endswith("/chat/completions") else f"{base}/chat/completions"
        return url, (entry.model or "gpt-4o-mini").strip(), "Custom Endpoint"
    cfg = PROVIDER_CONFIG.get(entry.provider)
    if not cfg:
        return None
    if task == "vision" and not (entry.model or "").strip():
        # Route image requests only to providers with a vision-capable model.
        if VISION_MODELS.get(entry.provider) is None:
            return None
    url = cfg["url"]
    if entry.provider == "cloudflare":
        acct_or_url = (entry.base_url or "").strip().rstrip("/")
        if acct_or_url.startswith("https://"):
            url = acct_or_url if acct_or_url.endswith("/chat/completions") else f"{acct_or_url}/chat/completions"
        elif acct_or_url:
            url = f"https://api.cloudflare.com/client/v4/accounts/{acct_or_url}/ai/v1/chat/completions"
        else:
            return None
    if task == "vision" and not (entry.model or "").strip():
        model = VISION_MODELS.get(entry.provider) or cfg["models"]["auto"]
    else:
        model = (entry.model or "").strip() or cfg["models"].get(task, cfg["models"]["auto"])
    return url, model, cfg["label"]


def _order_pool_by_usage(pool: list[GatewayKey], task: str) -> list[GatewayKey]:
    now = time.monotonic()

    def sort_key(entry: GatewayKey) -> tuple[int, int]:
        target = _resolve_target(entry, task)
        model = target[1] if target else "unknown"
        slot = f"{entry.provider}:{model}:{entry.api_key[-6:]}"
        in_cooldown = 1 if _cooldown_until.get(slot, 0.0) > now else 0
        used = _model_usage.get(f"{entry.provider}:{model}", 0)
        return (in_cooldown, used)

    return sorted(pool, key=sort_key)


async def complete_chat(
    messages: list[dict[str, Any]],
    task: str = "auto",
    temperature: float = 0.4,
    max_tokens: int = 1400,
    client_keys: list[GatewayKey] | None = None,
) -> CompletionResult:
    raw_pool = build_key_pool(client_keys)
    if not raw_pool:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No AI provider keys configured. Add a workspace key or configure server provider keys.",
        )

    pool = _order_pool_by_usage(raw_pool, task)
    start = time.perf_counter()
    errors: list[str] = []

    async with httpx.AsyncClient(timeout=45.0) as client:
        for idx, entry in enumerate(pool):
            target = _resolve_target(entry, task)
            if not target:
                continue
            url, model, label = target
            slot = f"{entry.provider}:{model}:{entry.api_key[-6:]}"
            try:
                res = await client.post(
                    url,
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {entry.api_key}",
                        "User-Agent": "ChatrixAcademicAI/1.0",
                    },
                    json={
                        "model": model,
                        "messages": messages,
                        "temperature": temperature,
                        "max_tokens": max_tokens,
                        "stream": False,
                    },
                )
                if res.status_code >= 400:
                    if res.status_code == 429:
                        _cooldown_until[slot] = time.monotonic() + 60.0
                    errors.append(f"{label} ({res.status_code})")
                    continue
                data = res.json()
                reply = data.get("choices", [{}])[0].get("message", {}).get("content", "")
                if not reply:
                    errors.append(f"{label} (empty)")
                    continue
                _model_usage[f"{entry.provider}:{model}"] += 1
                tokens = int(data.get("usage", {}).get("total_tokens", 0) or 0)
                latency_ms = int((time.perf_counter() - start) * 1000)
                return CompletionResult(
                    reply=reply,
                    provider=label,
                    model=model,
                    swaps=idx,
                    latency_ms=latency_ms,
                    tokens_used=tokens,
                )
            except httpx.HTTPError as exc:
                errors.append(f"{label} ({exc.__class__.__name__})")

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"All configured providers failed: {', '.join(errors)}",
    )


async def stream_chat(
    messages: list[dict[str, Any]],
    task: str = "auto",
    temperature: float = 0.4,
    max_tokens: int = 1400,
    client_keys: list[GatewayKey] | None = None,
) -> AsyncIterator[dict[str, Any]]:
    raw_pool = build_key_pool(client_keys)
    if not raw_pool:
        yield {
            "type": "error",
            "message": "No AI provider keys configured. Add a workspace key or configure server provider keys.",
        }
        return

    pool = _order_pool_by_usage(raw_pool, task)
    start = time.perf_counter()
    errors: list[str] = []

    async with httpx.AsyncClient(timeout=60.0) as client:
        for idx, entry in enumerate(pool):
            target = _resolve_target(entry, task)
            if not target:
                continue
            url, model, label = target
            slot = f"{entry.provider}:{model}:{entry.api_key[-6:]}"
            try:
                async with client.stream(
                    "POST",
                    url,
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {entry.api_key}",
                        "User-Agent": "ChatrixAcademicAI/1.0",
                    },
                    json={
                        "model": model,
                        "messages": messages,
                        "temperature": temperature,
                        "max_tokens": max_tokens,
                        "stream": True,
                    },
                ) as res:
                    if res.status_code >= 400:
                        if res.status_code == 429:
                            _cooldown_until[slot] = time.monotonic() + 60.0
                        errors.append(f"{label} ({res.status_code})")
                        continue

                    _model_usage[f"{entry.provider}:{model}"] += 1
                    yield {
                        "type": "meta",
                        "provider": label,
                        "model": model,
                        "swaps": idx,
                    }
                    async for line in res.aiter_lines():
                        if not line or not line.startswith("data:"):
                            continue
                        payload = line[5:].strip()
                        if payload == "[DONE]":
                            break
                        try:
                            chunk = json.loads(payload)
                            delta = chunk.get("choices", [{}])[0].get("delta", {}).get("content")
                            if delta:
                                yield {"type": "delta", "text": delta}
                        except json.JSONDecodeError:
                            continue

                    yield {"type": "done", "latency_ms": int((time.perf_counter() - start) * 1000)}
                    return
            except httpx.HTTPError as exc:
                errors.append(f"{label} ({exc.__class__.__name__})")

    yield {
        "type": "error",
        "message": f"All configured providers failed: {', '.join(errors)}",
    }
