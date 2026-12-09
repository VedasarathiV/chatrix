"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Cpu, RefreshCw } from "lucide-react";

const SAMPLES = [
  {
    id: "os",
    tab: "OS · 2-Mark",
    prompt: "Explain Deadlock prevention for my OS exam with 2-mark points.",
    badge: "STUDY CONCEPT TUTOR · GROUNDED",
    answer:
      "Break any one of the 4 Coffman conditions: Mutual Exclusion, Hold & Wait, No Preemption, or Circular Wait (total resource ordering).",
    route: "groq#1 (llama-3.3-70b) → gemini#0 fallback ready",
    swapNote: "429 on key #1 → swapped to key #2 in 12ms",
  },
  {
    id: "code",
    tab: "Lab · Python",
    prompt: "Why does binary search need a sorted array? Show O(log n) template.",
    badge: "LAB CODE DEBUGGER · O(log n)",
    answer:
      "Mid-point comparison assumes monotonicity so half the search space can be discarded safely each step: while lo <= hi: mid = (lo + hi) // 2.",
    route: "mistral#0 (codestral-latest) → openrouter#1 ready",
    swapNote: "Auto-routed to Code tier (Codestral / Qwen 2.5 Coder)",
  },
  {
    id: "pool",
    tab: "15+ Providers",
    prompt: "What happens if my free Groq or Gemini key hits a rate limit?",
    badge: "FREELMAPI AUTO KEY-SWAP",
    answer:
      "Chatrix puts the 429 key on a 60s cooldown and immediately routes to the least-used healthy key across 15 cloud providers or your Custom endpoint.",
    route: "cerebras#0 → cohere#0 → nvidia#0 ready",
    swapNote: "Hosted pool: 30/day · Own keys: Unlimited",
  },
];

export default function HeroInteractiveRouter() {
  const [selected, setSelected] = useState(0);
  const [simulatedSwap, setSimulatedSwap] = useState(false);

  const item = SAMPLES[selected];

  return (
    <div className="rounded-2xl border border-[#cbd5e1] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#b45309]">
            <Cpu className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0f172a]">Auto Key-Swap Router</p>
            <p className="text-[11px] text-[#64748b]">
              {simulatedSwap ? "Swapped: gemini#0 → cerebras#0 (healthy)" : `Active: ${item.route}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSimulatedSwap((s) => !s)}
          className="inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534] transition hover:bg-[#bbf7d0]"
          title="Click to simulate 429 failover"
        >
          <RefreshCw className="h-3 w-3" /> {simulatedSwap ? "SWAPPED 200 OK" : "200 OK"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SAMPLES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setSelected(idx);
              setSimulatedSwap(false);
            }}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              selected === idx
                ? "bg-[#0f2942] text-white"
                : "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:bg-[#f1f5f9]"
            }`}
          >
            {s.tab}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-3 text-xs">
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
        <Link href="/chat" className="font-semibold text-[#0f2942] hover:underline">
          Try live →
        </Link>
      </div>
    </div>
  );
}

