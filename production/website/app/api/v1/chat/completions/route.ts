import { NextRequest, NextResponse } from "next/server";
import { POST as chatPost } from "@/app/api/chat/route";

export const runtime = "nodejs";

/**
 * OpenAI-compatible FreeLLMAPI-style unified endpoint:
 * POST /api/v1/chat/completions
 * Accepts standard { model, messages, stream, temperature, max_tokens }
 * and Authorization: Bearer <cx-... or provider key>.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawModel = typeof body?.model === "string" ? body.model.trim() : "auto";
    const taskMap = new Set(["auto", "study", "code", "reasoning", "fast"]);
    const task = taskMap.has(rawModel) ? rawModel : "auto";
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const wantStream = body?.stream === true;

    const auth = req.headers.get("authorization") || "";
    const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";

    // If caller passes an external provider key (gsk_, AIza, nvapi-, sk-or-, etc.), forward it as a single-request client key.
    // Virtual Chatrix endpoint keys (cx-...) use the encrypted hosted server pool.
    const keys: Array<{ provider: string; apiKey: string; model?: string }> = [];
    if (bearer && !bearer.startsWith("cx-") && bearer.length > 8) {
      let provider = "openrouter";
      if (bearer.startsWith("gsk_")) provider = "groq";
      else if (bearer.startsWith("AIza") || bearer.startsWith("AQ.")) provider = "gemini";
      else if (bearer.startsWith("csk-")) provider = "cerebras";
      else if (bearer.startsWith("nvapi-")) provider = "nvidia";
      else if (bearer.startsWith("hf_")) provider = "huggingface";
      else if (bearer.startsWith("sk-proj-") || bearer.startsWith("sk-live-")) provider = "openai";
      keys.push({
        provider,
        apiKey: bearer,
        model: taskMap.has(rawModel) ? undefined : rawModel,
      });
    }

    const proxiedReq = new NextRequest(req.url, {
      method: "POST",
      headers: req.headers,
      body: JSON.stringify({
        messages,
        task,
        stream: wantStream,
        temperature: typeof body?.temperature === "number" ? body.temperature : 0.4,
        maxTokens: typeof body?.max_tokens === "number" ? body.max_tokens : 1400,
        keys,
      }),
    });

    const res = await chatPost(proxiedReq);
    if (wantStream || !res.ok) {
      return res;
    }

    const data = await res.json();
    return NextResponse.json({
      id: `chatcmpl-cx-${Date.now()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: data.model || rawModel,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: data.reply || "" },
          finish_reason: "stop",
        },
      ],
      x_chatrix: {
        provider: data.provider,
        model: data.model,
        swaps: data.swaps ?? 0,
        latencyMs: data.latencyMs ?? 0,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: { message: err instanceof Error ? err.message : "Invalid OpenAI-compatible request." } },
      { status: 400 },
    );
  }
}

