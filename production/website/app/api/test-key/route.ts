import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const TEST_ENDPOINTS: Record<string, { url: string; model: string; label: string }> = {
  groq: {
    label: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.1-8b-instant",
  },
  gemini: {
    label: "Google Gemini",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-2.0-flash",
  },
  cerebras: {
    label: "Cerebras",
    url: "https://api.cerebras.ai/v1/chat/completions",
    model: "llama3.1-8b",
  },
  openrouter: {
    label: "OpenRouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    model: "google/gemma-4-31b-it:free",
  },
  mistral: {
    label: "Mistral",
    url: "https://api.mistral.ai/v1/chat/completions",
    model: "mistral-small-latest",
  },
  nvidia: {
    label: "NVIDIA NIM",
    url: "https://integrate.api.nvidia.com/v1/chat/completions",
    model: "nvidia/nemotron-3.5-lightning-30b-a3b",
  },
  huggingface: {
    label: "HuggingFace Router",
    url: "https://router.huggingface.co/v1/chat/completions",
    model: "Qwen/Qwen2.5-72B-Instruct",
  },
  cohere: {
    label: "Cohere",
    url: "https://api.cohere.ai/compatibility/v1/chat/completions",
    model: "command-r-08-2024",
  },
  zhipu: {
    label: "Z.ai (Zhipu)",
    url: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    model: "glm-4.5-flash",
  },
  opencode: {
    label: "OpenCode Zen",
    url: "https://opencode.ai/zen/v1/chat/completions",
    model: "grok-code",
  },
  requesty: {
    label: "Requesty",
    url: "https://router.requesty.ai/v1/chat/completions",
    model: "google/gemini-2.5-flash",
  },
  sealion: {
    label: "SEA-LION",
    url: "https://api.sea-lion.ai/v1/chat/completions",
    model: "aisingapore/Gemma-SEA-LION-v3-9B-IT",
  },
  navyai: {
    label: "NavyAI",
    url: "https://api.navy/v1/chat/completions",
    model: "llama-3.1-8b-instruct",
  },
  longcat: {
    label: "LongCat",
    url: "https://api.longcat.chat/openai/v1/chat/completions",
    model: "LongCat-Flash-Chat",
  },
  orcarouter: {
    label: "OrcaRouter",
    url: "https://api.orcarouter.ai/v1/chat/completions",
    model: "orcarouter/free",
  },
  cloudflare: {
    label: "Cloudflare Workers AI",
    url: "",
    model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  },
  openai: {
    label: "OpenAI",
    url: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini",
  },
  deepseek: {
    label: "DeepSeek",
    url: "https://api.deepseek.com/v1/chat/completions",
    model: "deepseek-chat",
  },
  xai: {
    label: "xAI Grok",
    url: "https://api.x.ai/v1/chat/completions",
    model: "grok-3-mini",
  },
  together: {
    label: "Together AI",
    url: "https://api.together.xyz/v1/chat/completions",
    model: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
  },
};

export async function POST(req: NextRequest) {
  const start = Date.now();
  try {
    const body = await req.json();
    const provider = typeof body?.provider === "string" ? body.provider : "";
    const apiKey = typeof body?.apiKey === "string" ? body.apiKey.trim() : "";
    const baseUrl = typeof body?.baseUrl === "string" ? body.baseUrl.trim().replace(/\/+$/, "") : "";
    const customModel = typeof body?.model === "string" ? body.model.trim() : "";

    let url = "";
    let model = "";

    if (provider === "custom") {
      if (!baseUrl.startsWith("https://")) {
        return NextResponse.json({ ok: false, message: "Custom Base URL must start with https://" }, { status: 400 });
      }
      url = baseUrl.endsWith("/chat/completions") ? baseUrl : `${baseUrl}/chat/completions`;
      model = customModel || "gpt-4o-mini";
    } else if (provider === "cloudflare") {
      if (!baseUrl) {
        return NextResponse.json({ ok: false, message: "Cloudflare Account ID is required." }, { status: 400 });
      }
      url = baseUrl.startsWith("https://")
        ? baseUrl.endsWith("/chat/completions")
          ? baseUrl
          : `${baseUrl}/chat/completions`
        : `https://api.cloudflare.com/client/v4/accounts/${baseUrl}/ai/v1/chat/completions`;
      model = customModel || TEST_ENDPOINTS.cloudflare.model;
    } else {
      const cfg = TEST_ENDPOINTS[provider];
      if (!cfg) {
        return NextResponse.json({ ok: false, message: "Invalid provider." }, { status: 400 });
      }
      url = cfg.url;
      model = customModel || cfg.model;
    }

    if (apiKey.length < 8) {
      return NextResponse.json({ ok: false, message: "Invalid provider or key." }, { status: 400 });
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply OK" }],
        max_tokens: 6,
      }),
    });

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        status: res.status,
        latencyMs,
        message: res.status === 429 ? "Rate limited (429)" : `HTTP ${res.status}`,
      });
    }

    return NextResponse.json({
      ok: true,
      status: 200,
      latencyMs,
      model,
      message: `200 OK (${latencyMs}ms)`,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, status: 500, message: err instanceof Error ? err.message : "Network error" },
      { status: 500 },
    );
  }
}
