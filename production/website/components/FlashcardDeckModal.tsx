"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCw, X } from "lucide-react";

interface Card {
  q: string;
  a: string;
}

export function extractFlashcards(text: string): Card[] {
  const cards: Card[] = [];
  const lines = text.split("\n");
  let currentQ = "";
  let currentA = "";
  let mode: "q" | "a" | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    const qMatch = line.match(/^(?:\d+\.\s*)?(?:\*\*)?(?:Q(?:uestion)?\s*\d*|Front)[:.)\-\s*]+(.+)/i);
    const aMatch = line.match(/^(?:\*\*)?(?:A(?:nswer)?|Back)[:.)\-\s*]+(.+)/i);

    if (qMatch) {
      if (currentQ && currentA) {
        cards.push({ q: currentQ.replace(/\*\*/g, "").trim(), a: currentA.replace(/\*\*/g, "").trim() });
      }
      currentQ = qMatch[1];
      currentA = "";
      mode = "q";
    } else if (aMatch) {
      currentA = aMatch[1];
      mode = "a";
    } else if (line && mode === "a") {
      currentA += (currentA ? "\n" : "") + line;
    } else if (line && mode === "q") {
      currentQ += (currentQ ? "\n" : "") + line;
    }
  }
  if (currentQ && currentA) {
    cards.push({ q: currentQ.replace(/\*\*/g, "").trim(), a: currentA.replace(/\*\*/g, "").trim() });
  }

  if (cards.length === 0) {
    const bullets = text
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => /^(\d+\.|[-*])\s+/.test(l) && l.includes("—") || l.includes(":"));
    for (const b of bullets.slice(0, 12)) {
      const sep = b.includes("—") ? "—" : ":";
      const idx = b.indexOf(sep);
      if (idx > 2) {
        cards.push({
          q: b.slice(0, idx).replace(/^(\d+\.|[-*])\s+/, "").replace(/\*\*/g, "").trim(),
          a: b.slice(idx + 1).replace(/\*\*/g, "").trim(),
        });
      }
    }
  }

  return cards;
}

export default function FlashcardDeckModal({
  content,
  onClose,
}: {
  content: string;
  onClose: () => void;
}) {
  const cards = useMemo(() => extractFlashcards(content), [content]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = cards[index];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#1e1e1e] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Interactive Study Flashcards</h2>
            <p className="text-xs text-neutral-400">
              {cards.length > 0 ? `Card ${index + 1} of ${cards.length}` : "No Q&A pairs detected"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-[#2f2f2f] hover:text-white"
            aria-label="Close flashcards"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {card ? (
          <>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="mt-5 flex min-h-[210px] w-full flex-col items-center justify-center rounded-2xl border border-white/15 bg-[#262626] p-6 text-center transition hover:border-white/30"
            >
              <span className="mb-3 rounded-full bg-[#171717] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                {flipped ? "Answer" : "Question (Click to flip)"}
              </span>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-100">
                {flipped ? card.a : card.q}
              </p>
            </button>

            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setIndex((i) => Math.max(0, i - 1));
                  setFlipped(false);
                }}
                disabled={index === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#262626] px-3 py-1.5 text-xs text-neutral-200 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-200"
              >
                <RotateCw className="h-3.5 w-3.5" /> Flip Card
              </button>

              <button
                type="button"
                onClick={() => {
                  setIndex((i) => Math.min(cards.length - 1, i + 1));
                  setFlipped(false);
                }}
                disabled={index >= cards.length - 1}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#262626] px-3 py-1.5 text-xs text-neutral-200 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          <p className="mt-5 text-xs text-neutral-400">
            Ask Chatrix to generate flashcards (or click the <strong>Exam Flashcards</strong> chip), then click{" "}
            <strong>Flip-Cards</strong> under the reply!
          </p>
        )}
      </div>
    </div>
  );
}

