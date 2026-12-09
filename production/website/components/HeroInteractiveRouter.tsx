"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Cpu, RefreshCw, ShieldCheck, Zap } from "lucide-react";

const SAMPLES = [
  {
    id: "os",
    tab: "OS · 2-Mark",
    prompt: "Explain Deadlock prevention for my OS exam with 2-mark points.",
    badge: "STUDY CONCEPT TUTOR · GROUNDED",
    answer:
      "Break any one of the 4 Coffman conditions: Mutual Exclusion, Hold & Wait, No Preemption, or Circular Wait (total resource ordering).",
    route: "gemini#0 (gemini-2.5-flash) → cloudflare#0 ready",
    swapNote: "429 on key #1 → swapped to key #2 in 12ms",
    activeNode: "Gemini 2.5",
    backupNode: "Cloudflare 70B",
  },
  {
    id: "code",
    tab: "Lab · Python",
    prompt: "Why does binary search need a sorted array? Show O(log n) template.",
    badge: "LAB CODE DEBUGGER · O(log n)",
    answer:
      "Mid-point comparison assumes monotonicity so half the search space can be discarded safely each step: while lo <= hi: mid = (lo + hi) // 2.",
    route: "nvidia#0 (nemotron-3.5-vl) → openrouter#0 ready",
    swapNote: "Auto-routed to Code tier (Nemotron 3.5 / OpenRouter)",
    activeNode: "NVIDIA 120B",
    backupNode: "OpenRouter Free",
  },
  {
    id: "pool",
    tab: "Free + Paid BYOK",
    prompt: "What happens if my free key hits a rate limit or I add a paid OpenAI key?",
    badge: "FREELMAPI AUTO KEY-SWAP",
    answer:
      "Chatrix puts the 429 key on a 60s cooldown and immediately routes to the next healthy free or paid BYOK key across one unified /api/v1 endpoint.",
    route: "cohere#0 → cloudflare#0 → openai#byok ready",
    swapNote: "Hosted pool: 30/day · Own/Paid keys: Unlimited",
    activeNode: "Cohere Cmd-A",
    backupNode: "OpenAI / Custom",
  },
];

export default function HeroInteractiveRouter() {
  const [selected, setSelected] = useState(0);
  const [simulatedSwap, setSimulatedSwap] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSelected((prev) => (prev + 1) % SAMPLES.length);
      setSimulatedSwap(false);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused]);

  const item = SAMPLES[selected];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-2xl border border-[#cbd5e1] bg-white/95 p-5 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.18)] backdrop-blur transition-all duration-300 hover:border-[#94a3b8]"
    >
      {/* Top router bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#b45309]">
            <Cpu className="h-4 w-4" aria-hidden />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#10b981] animate-ping" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#10b981]" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0f172a]">Auto Key-Swap Router</p>
            <p className="text-[11px] text-[#64748b]">
              {simulatedSwap ? `429 cooldown → ${item.backupNode} (healthy)` : `Active: ${item.route}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setPaused(true);
            setSimulatedSwap((s) => !s);
          }}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
            simulatedSwap
              ? "bg-[#fef3c7] text-[#92400e] ring-1 ring-[#f59e0b]/40"
              : "bg-[#dcfce7] text-[#166534] hover:bg-[#bbf7d0]"
          }`}
          title="Click to simulate 429 failover"
        >
          <RefreshCw className={`h-3 w-3 ${simulatedSwap ? "animate-spin" : ""}`} />
          {simulatedSwap ? "SWAPPED 200 OK" : "200 OK"}
        </button>
      </div>

      {/* Animated 3-node packet flow */}
      <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-semibold text-[#0f172a] shadow-2xs ring-1 ring-[#e2e8f0]">
          <Zap className="h-3 w-3 text-[#f59e0b]" /> Prompt
        </span>
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#e2e8f0]">
          <div className="animate-flow-packet absolute inset-y-0 w-10 rounded-full bg-gradient-to-r from-transparent via-[#0f2942] to-[#f59e0b]" />
        </div>
        <span className="inline-flex items-center gap-1 rounded-md bg-[#0f2942] px-2 py-1 font-semibold text-white">
          <ShieldCheck className="h-3 w-3 text-[#fbbf24]" /> /api/v1
        </span>
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#e2e8f0]">
          <div className="animate-flow-packet absolute inset-y-0 w-10 rounded-full bg-gradient-to-r from-transparent via-[#10b981] to-[#0f2942]" />
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-all duration-300 ${
            simulatedSwap
              ? "bg-[#dcfce7] text-[#166534] ring-1 ring-[#10b981]/40"
              : "bg-white text-[#0f172a] shadow-2xs ring-1 ring-[#e2e8f0]"
          }`}
        >
          {simulatedSwap ? item.backupNode : item.activeNode}
        </span>
      </div>

      {/* Interactive mode tabs */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SAMPLES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setPaused(true);
              setSelected(idx);
              setSimulatedSwap(false);
            }}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
              selected === idx
                ? "bg-[#0f2942] text-white shadow-xs"
                : "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:bg-[#f1f5f9]"
            }`}
          >
            {s.tab}
          </button>
        ))}
      </div>

      <div key={item.id} className="mt-3 space-y-3 text-xs animate-fadeIn">
        <div className="ml-auto max-w-[90%] rounded-2xl rounded-br-sm bg-[#f1f5f9] px-4 py-2.5 font-medium text-[#0f172a]">
          {item.prompt}
        </div>
        <div className="rounded-2xl rounded-bl-sm border border-[#e2e8f0] bg-[#f8fafc] p-4 leading-relaxed text-[#334155]">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#b45309]">{item.badge}</p>
          {item.answer}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[#e2e8f0] pt-3 text-[11px] text-[#64748b]">
        <span>{item.swapNote}</span>
        <Link href="/chat" className="inline-flex items-center gap-1 font-semibold text-[#0f2942] hover:underline">
          Try live <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
