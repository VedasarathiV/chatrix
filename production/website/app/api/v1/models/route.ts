import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    object: "list",
    data: [
      { id: "auto", object: "model", owned_by: "chatrix-router", description: "Auto Key-Swap (Best Healthy Free/BYOK Pool)" },
      { id: "study", object: "model", owned_by: "chatrix-router", description: "Academic Tutor Tier (Gemini 2.5 Flash / Llama 3.3 70B)" },
      { id: "code", object: "model", owned_by: "chatrix-router", description: "Code & Lab Tier (Nemotron 3.5 / Codestral / Qwen Coder)" },
      { id: "reasoning", object: "model", owned_by: "chatrix-router", description: "Deep Reasoning Tier (DeepSeek R1 / Nemotron Reasoning / Gemini Pro)" },
      { id: "fast", object: "model", owned_by: "chatrix-router", description: "Ultra-Fast Tier (Gemini 2.0 Flash / Llama 3.1 8B / Command-R)" },
    ],
  });
}

