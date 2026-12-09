# Chatrix Auto-Swapping Key Router (`freellmapi`-style)

OpenAI-compatible `/v1` router that automatically rotates multiple API keys per provider and fails over across free-tier LLM providers (`Groq`, `Google Gemini`, `Cerebras`, `OpenRouter`, `Mistral`, `NVIDIA NIM`, `HuggingFace`, and local `Ollama`) on `429` rate limits, `401/402/403` quota/key errors, or `5xx` outages.

## Quick Start

```sh
export GROQ_API_KEYS="gsk_key1,gsk_key2"
export GEMINI_API_KEYS="AIza_key1,AIza_key2"
export OPENROUTER_API_KEYS="sk-or-key1"
node key-router/server.mjs
```

- Chat completions: `POST http://127.0.0.1:3099/v1/chat/completions` (`model: "auto"` or `"groq:llama-3.3-70b-versatile"`)
- Live key & cooldown dashboard: `GET http://127.0.0.1:3099/v1/router/status`
- Run tests: `node --test key-router/router.test.mjs`

