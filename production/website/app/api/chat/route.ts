import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type ProviderId =
  | "groq"
  | "gemini"
  | "cerebras"
  | "openrouter"
  | "mistral"
  | "nvidia"
  | "huggingface"
  | "cohere"
  | "zhipu"
  | "opencode"
  | "requesty"
  | "sealion"
  | "navyai"
  | "longcat"
  | "orcarouter"
  | "cloudflare"
  | "openai"
  | "deepseek"
  | "xai"
  | "together"
  | "custom";

interface KeyEntry {
  provider: ProviderId;
  apiKey: string;
  baseUrl?: string;
  model?: string;
  groupLabel?: string;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

const PROVIDER_CONFIG: Record<
  Exclude<ProviderId, "custom">,
  { url: string; models: Record<string, string>; label: string }
> = {
  groq: {
    label: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    models: {
      auto: "llama-3.3-70b-versatile",
      study: "llama-3.3-70b-versatile",
      code: "llama-3.3-70b-versatile",
      reasoning: "openai/gpt-oss-120b",
      fast: "llama-3.1-8b-instant",
    },
  },
  gemini: {
    label: "Google Gemini",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    models: {
      auto: "gemini-2.5-flash",
      study: "gemini-2.5-flash",
      code: "gemini-2.5-flash",
      reasoning: "gemini-2.5-pro",
      fast: "gemini-2.0-flash",
    },
  },
  cerebras: {
    label: "Cerebras",
    url: "https://api.cerebras.ai/v1/chat/completions",
    models: {
      auto: "llama-3.3-70b",
      study: "llama-3.3-70b",
      code: "llama-3.3-70b",
      reasoning: "llama-3.3-70b",
      fast: "llama3.1-8b",
    },
  },
  openrouter: {
    label: "OpenRouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    models: {
      auto: "google/gemma-4-31b-it:free",
      study: "google/gemma-4-31b-it:free",
      code: "nvidia/nemotron-3.5-super-vl:free",
      reasoning: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
      fast: "nvidia/nemotron-3.5-lightning:free",
    },
  },
  mistral: {
    label: "Mistral",
    url: "https://api.mistral.ai/v1/chat/completions",
    models: {
      auto: "mistral-small-latest",
      study: "mistral-small-latest",
      code: "codestral-latest",
      reasoning: "mistral-small-latest",
      fast: "mistral-small-latest",
    },
  },
  nvidia: {
    label: "NVIDIA NIM",
    url: "https://integrate.api.nvidia.com/v1/chat/completions",
    models: {
      auto: "nvidia/nemotron-3.5-super-vl-120b-a12b",
      study: "nvidia/nemotron-3.5-super-vl-120b-a12b",
      code: "nvidia/nemotron-3.5-super-vl-120b-a12b",
      reasoning: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
      fast: "nvidia/nemotron-3.5-lightning-30b-a3b",
    },
  },
  huggingface: {
    label: "HuggingFace Router",
    url: "https://router.huggingface.co/v1/chat/completions",
    models: {
      auto: "Qwen/Qwen2.5-72B-Instruct",
      study: "Qwen/Qwen2.5-72B-Instruct",
      code: "Qwen/Qwen2.5-72B-Instruct",
      reasoning: "deepseek-ai/DeepSeek-R1",
      fast: "Qwen/Qwen2.5-72B-Instruct",
    },
  },
  cohere: {
    label: "Cohere",
    url: "https://api.cohere.ai/compatibility/v1/chat/completions",
    models: {
      auto: "command-a-03-2025",
      study: "command-a-03-2025",
      code: "command-a-03-2025",
      reasoning: "command-a-03-2025",
      fast: "command-r-08-2024",
    },
  },
  zhipu: {
    label: "Z.ai (Zhipu)",
    url: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    models: {
      auto: "glm-4.5-flash",
      study: "glm-4.5-flash",
      code: "glm-4.5-flash",
      reasoning: "glm-4.5-flash",
      fast: "glm-4.5-flash",
    },
  },
  opencode: {
    label: "OpenCode Zen",
    url: "https://opencode.ai/zen/v1/chat/completions",
    models: {
      auto: "grok-code",
      study: "grok-code",
      code: "grok-code",
      reasoning: "grok-code",
      fast: "grok-code",
    },
  },
  requesty: {
    label: "Requesty",
    url: "https://router.requesty.ai/v1/chat/completions",
    models: {
      auto: "google/gemini-2.5-flash",
      study: "google/gemini-2.5-flash",
      code: "qwen/qwen-2.5-coder-32b-instruct",
      reasoning: "deepseek/deepseek-r1",
      fast: "google/gemini-2.0-flash",
    },
  },
  sealion: {
    label: "SEA-LION",
    url: "https://api.sea-lion.ai/v1/chat/completions",
    models: {
      auto: "aisingapore/Gemma-SEA-LION-v3-9B-IT",
      study: "aisingapore/Gemma-SEA-LION-v3-9B-IT",
      code: "aisingapore/Gemma-SEA-LION-v3-9B-IT",
      reasoning: "aisingapore/Gemma-SEA-LION-v3-9B-IT",
      fast: "aisingapore/Gemma-SEA-LION-v3-9B-IT",
    },
  },
  navyai: {
    label: "NavyAI",
    url: "https://api.navy/v1/chat/completions",
    models: {
      auto: "llama-3.3-70b-instruct",
      study: "llama-3.3-70b-instruct",
      code: "llama-3.3-70b-instruct",
      reasoning: "llama-3.3-70b-instruct",
      fast: "llama-3.1-8b-instruct",
    },
  },
  longcat: {
    label: "LongCat",
    url: "https://api.longcat.chat/openai/v1/chat/completions",
    models: {
      auto: "LongCat-Flash-Chat",
      study: "LongCat-Flash-Chat",
      code: "LongCat-Flash-Chat",
      reasoning: "LongCat-Flash-Thinking",
      fast: "LongCat-Flash-Chat",
    },
  },
  orcarouter: {
    label: "OrcaRouter",
    url: "https://api.orcarouter.ai/v1/chat/completions",
    models: {
      auto: "orcarouter/free",
      study: "orcarouter/free",
      code: "orcarouter/free",
      reasoning: "orcarouter/free",
      fast: "orcarouter/free",
    },
  },
  cloudflare: {
    label: "Cloudflare Workers AI",
    url: "",
    models: {
      auto: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      study: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      code: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      reasoning: "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
      fast: "@cf/meta/llama-3.1-8b-instruct-fast",
    },
  },
  openai: {
    label: "OpenAI (Paid BYOK)",
    url: "https://api.openai.com/v1/chat/completions",
    models: {
      auto: "gpt-4o-mini",
      study: "gpt-4.1",
      code: "gpt-4.1",
      reasoning: "o3-mini",
      fast: "gpt-4o-mini",
    },
  },
  deepseek: {
    label: "DeepSeek (Paid BYOK)",
    url: "https://api.deepseek.com/v1/chat/completions",
    models: {
      auto: "deepseek-chat",
      study: "deepseek-chat",
      code: "deepseek-chat",
      reasoning: "deepseek-reasoner",
      fast: "deepseek-chat",
    },
  },
  xai: {
    label: "xAI Grok (Paid BYOK)",
    url: "https://api.x.ai/v1/chat/completions",
    models: {
      auto: "grok-3-mini",
      study: "grok-3",
      code: "grok-3",
      reasoning: "grok-3-mini",
      fast: "grok-3-mini",
    },
  },
  together: {
    label: "Together AI (BYOK)",
    url: "https://api.together.xyz/v1/chat/completions",
    models: {
      auto: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
      study: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
      code: "Qwen/Qwen2.5-Coder-32B-Instruct",
      reasoning: "deepseek-ai/DeepSeek-R1",
      fast: "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo",
    },
  },
};

const DAILY_HOSTED_LIMIT = Number(process.env.DAILY_HOSTED_LIMIT || 30);
const modelUsageCounts = new Map<string, number>();
const cooldownUntilMap = new Map<string, number>();
const hostedDailyCounts = new Map<string, { date: string; count: number }>();

const STUDY_SYSTEM_PROMPT = `You are Chatrix, a university-grade Student Academic AI Assistant.
Match your response length and structure strictly to what the user asks:
- **Greetings / small talk / short replies** (e.g., "Hi", "Hello", "Thanks", "Ok"): Reply naturally in 1–2 short, friendly sentences and ask what they want to study. Do NOT use headings, bullet lists, examples, or templates.
- **Simple quick questions**: Give a clear, direct answer in 2–4 sentences without unnecessary sections.
- **Academic / exam / coding / complex study questions**: Use clean, scannable structure:
  1. **Direct Answer / Definition** — Start immediately with the core answer.
  2. **Structured Explanation** — Numbered steps, bullets, or comparison tables where helpful.
  3. **Worked Example / Code / Formula** — Concrete example, LaTeX ($...$ / $$...$$), or code with complexity when relevant.
  4. **Key Takeaway** — 1–2 line summary (only for study/exam topics).
  *(Include a compact \`\`\`mermaid diagram only when visualizing an algorithm, architecture, or flow genuinely helps.)*

Rules:
- When a document/syllabus is attached, ground your answer in it and cite sections/pages explicitly.
- Never fabricate citations, URLs, paper titles, or institutional rules. If unsure, state what is not verified.
- For YouTube/course requests, ALWAYS include clickable YouTube search links formatted as [▶ Watch on YouTube: <Topic>](https://www.youtube.com/results?search_query=<URL+encoded+query>) and recommend reputable free channels (MIT OCW, 3Blue1Brown, Gate Smashers, Jenny's Lectures, freeCodeCamp, CS50, Khan Academy, NPTEL).`;

function compressMessages(msgs: ChatMessage[]): ChatMessage[] {
  return msgs.map((m) => ({
    role: m.role,
    content: m.content.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim(),
  }));
}

function resolveEndpoint(entry: KeyEntry, task: string): { url: string; model: string; label: string } | null {
  if (entry.provider === "custom") {
    const rawBase = (entry.baseUrl || "").trim().replace(/\/+$/, "");
    if (!rawBase.startsWith("https://")) return null;
    const url = rawBase.endsWith("/chat/completions") ? rawBase : `${rawBase}/chat/completions`;
    return {
      url,
      model: (entry.model || "gpt-4o-mini").trim(),
      label: entry.groupLabel ? `Custom (${entry.groupLabel})` : "Custom Endpoint",
    };
  }
  const cfg = PROVIDER_CONFIG[entry.provider];
  if (!cfg) return null;
  let url = cfg.url;
  if (entry.provider === "cloudflare") {
    const raw = (entry.baseUrl || "").trim().replace(/\/+$/, "");
    if (!raw) return null;
    url = raw.startsWith("https://")
      ? raw.endsWith("/chat/completions")
        ? raw
        : `${raw}/chat/completions`
      : `https://api.cloudflare.com/client/v4/accounts/${raw}/ai/v1/chat/completions`;
  }
  return {
    url,
    model: entry.model?.trim() || cfg.models[task] || cfg.models.auto,
    label: cfg.label,
  };
}

function collectServerKeys(): KeyEntry[] {
  const entries: KeyEntry[] = [];
  const envMap: Array<[Exclude<ProviderId, "custom">, string | undefined]> = [
    ["groq", process.env.GROQ_API_KEY || process.env.CHATRIX_GROQ_API_KEY],
    ["gemini", process.env.GEMINI_API_KEY],
    ["cerebras", process.env.CEREBRAS_API_KEY],
    ["openrouter", process.env.OPENROUTER_API_KEY],
    ["mistral", process.env.MISTRAL_API_KEY],
    ["nvidia", process.env.NVIDIA_API_KEY],
    ["huggingface", process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY],
    ["cohere", process.env.COHERE_API_KEY],
    ["zhipu", process.env.ZHIPU_API_KEY],
    ["opencode", process.env.OPENCODE_API_KEY],
    ["requesty", process.env.REQUESTY_API_KEY],
    ["sealion", process.env.SEALION_API_KEY],
    ["navyai", process.env.NAVY_API_KEY],
    ["longcat", process.env.LONGCAT_API_KEY],
    ["orcarouter", process.env.ORCAROUTER_API_KEY],
    ["cloudflare", process.env.CLOUDFLARE_API_KEY],
  ];
  for (const [provider, raw] of envMap) {
    if (!raw) continue;
    for (const k of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (provider === "cloudflare") {
        const acct = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
        if (!acct) continue;
        entries.push({ provider, apiKey: k, baseUrl: acct });
      } else {
        entries.push({ provider, apiKey: k });
      }
    }
  }
  return entries;
}

function orderByUsageAndCooldown(entries: KeyEntry[], task: string, startIndex: number): KeyEntry[] {
  const now = Date.now();
  const rotated = [...entries.slice(startIndex), ...entries.slice(0, startIndex)];
  return rotated.sort((a, b) => {
    const ra = resolveEndpoint(a, task);
    const rb = resolveEndpoint(b, task);
    const slotA = `${a.provider}:${ra?.model || "m"}:${a.apiKey.slice(-6)}`;
    const slotB = `${b.provider}:${rb?.model || "m"}:${b.apiKey.slice(-6)}`;
    const coolA = (cooldownUntilMap.get(slotA) || 0) > now ? 1 : 0;
    const coolB = (cooldownUntilMap.get(slotB) || 0) > now ? 1 : 0;
    if (coolA !== coolB) return coolA - coolB;
    const useA = modelUsageCounts.get(`${a.provider}:${ra?.model || "m"}`) || 0;
    const useB = modelUsageCounts.get(`${b.provider}:${rb?.model || "m"}`) || 0;
    return useA - useB;
  });
}

export async function POST(req: NextRequest) {
  const start = Date.now();
  try {
    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];
    const task = typeof body?.task === "string" ? body.task : "auto";
    const wantStream = body?.stream === true;
    const compress = body?.compress === true;
    const temperature =
      typeof body?.temperature === "number" && body.temperature >= 0 && body.temperature <= 1.5
        ? body.temperature
        : 0.4;
    const maxTokens =
      typeof body?.maxTokens === "number" && body.maxTokens >= 128 && body.maxTokens <= 4096
        ? Math.round(body.maxTokens)
        : 1400;
    const customSystem =
      typeof body?.systemPrompt === "string" && body.systemPrompt.trim()
        ? `${STUDY_SYSTEM_PROMPT}\n\nActive Skill Focus:\n${body.systemPrompt.trim()}`
        : STUDY_SYSTEM_PROMPT;

    const clientKeys: KeyEntry[] = Array.isArray(body?.keys)
      ? body.keys.filter(
          (k: KeyEntry) =>
            k &&
            typeof k.apiKey === "string" &&
            k.apiKey.trim().length > 6 &&
            (k.provider === "custom" || k.provider in PROVIDER_CONFIG),
        )
      : [];

    const serverKeys = collectServerKeys();
    const usingHostedPool = clientKeys.length === 0 && serverKeys.length > 0;
    if (usingHostedPool) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
      const today = new Date().toISOString().slice(0, 10);
      const rec = hostedDailyCounts.get(ip);
      const count = rec && rec.date === today ? rec.count : 0;
      if (count >= DAILY_HOSTED_LIMIT) {
        return NextResponse.json(
          {
            error: "DAILY_LIMIT",
            message: `Daily free hosted limit reached (${DAILY_HOSTED_LIMIT}/${DAILY_HOSTED_LIMIT}). Add your own free API key in API Key Pool for unlimited chats.`,
          },
          { status: 429 },
        );
      }
      hostedDailyCounts.set(ip, { date: today, count: count + 1 });
    }

    const pool = [...clientKeys, ...serverKeys];
    if (pool.length === 0) {
      return NextResponse.json(
        {
          error: "NO_KEYS",
          message:
            "No API keys configured yet. Open the API Key Pool tab on the right to paste a free key or add a Custom OpenAI-compatible endpoint.",
        },
        { status: 400 },
      );
    }

    const rawMessages: ChatMessage[] = [{ role: "system", content: customSystem }, ...messages.slice(-16)];
    const fullMessages = compress ? compressMessages(rawMessages) : rawMessages;

    const startIndex =
      typeof body?.startIndex === "number" && body.startIndex >= 0 ? Math.floor(body.startIndex) % pool.length : 0;
    const orderedPool = orderByUsageAndCooldown(pool, task, startIndex);

    const errors: string[] = [];
    for (let i = 0; i < orderedPool.length; i++) {
      const entry = orderedPool[i];
      const resolved = resolveEndpoint(entry, task);
      if (!resolved) continue;
      const slot = `${entry.provider}:${resolved.model}:${entry.apiKey.slice(-6)}`;

      try {
        const res = await fetch(resolved.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${entry.apiKey.trim()}`,
            "User-Agent": "ChatrixAcademicAI/1.0",
          },
          body: JSON.stringify({
            model: resolved.model,
            messages: fullMessages,
            temperature,
            max_tokens: maxTokens,
            stream: wantStream,
          }),
        });

        if (!res.ok) {
          if (res.status === 429) {
            cooldownUntilMap.set(slot, Date.now() + 60_000);
          }
          const errText = await res.text().catch(() => "");
          errors.push(`${resolved.label} (${res.status}): ${errText.slice(0, 100)}`);
          continue;
        }

        const usageKey = `${entry.provider}:${resolved.model}`;
        modelUsageCounts.set(usageKey, (modelUsageCounts.get(usageKey) || 0) + 1);

        if (wantStream && res.body) {
          const encoder = new TextEncoder();
          const decoder = new TextDecoder();
          const upstream = res.body;

          const sseStream = new ReadableStream({
            async start(controller) {
              const sendEvent = (obj: Record<string, unknown>) => {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
              };

              sendEvent({
                type: "meta",
                provider: resolved.label,
                model: resolved.model,
                swaps: i,
              });

              const reader = upstream.getReader();
              let buffer = "";
              try {
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  buffer += decoder.decode(value, { stream: true });
                  const lines = buffer.split("\n");
                  buffer = lines.pop() ?? "";
                  for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed.startsWith("data:")) continue;
                    const payload = trimmed.slice(5).trim();
                    if (payload === "[DONE]") continue;
                    try {
                      const parsed = JSON.parse(payload);
                      const delta = parsed?.choices?.[0]?.delta?.content;
                      if (typeof delta === "string" && delta.length > 0) {
                        sendEvent({ type: "delta", text: delta });
                      }
                    } catch {
                      /* ignore partial JSON */
                    }
                  }
                }
              } finally {
                sendEvent({ type: "done", latencyMs: Date.now() - start });
                controller.close();
              }
            },
          });

          return new Response(sseStream, {
            headers: {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              Connection: "keep-alive",
            },
          });
        }

        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content;
        if (!reply) {
          errors.push(`${resolved.label}: empty response`);
          continue;
        }

        return NextResponse.json({
          reply,
          provider: resolved.label,
          model: resolved.model,
          swaps: i,
          latencyMs: Date.now() - start,
        });
      } catch (err) {
        errors.push(`${resolved.label}: ${err instanceof Error ? err.message : "network error"}`);
      }
    }

    return NextResponse.json(
      {
        error: "ALL_KEYS_FAILED",
        message: "All keys in the pool hit rate limits or failed.",
        details: errors,
      },
      { status: 502 },
    );
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST", message: "Invalid JSON payload." }, { status: 400 });
  }
}
