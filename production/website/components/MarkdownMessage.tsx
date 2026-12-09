"use client";

import React, { useEffect, useId, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

function MermaidBlock({ code }: { code: string }) {
  const id = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function renderDiagram() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "strict",
          suppressErrorRendering: true,
        });
        const trimmed = code.trim();
        const isValid = await mermaid.parse(trimmed, { suppressErrors: true });
        if (!isValid) {
          if (!cancelled) setSvg(null);
          return;
        }
        const { svg: rendered } = await mermaid.render(`m-${id}`, trimmed);
        if (!cancelled) setSvg(rendered);
      } catch {
        if (!cancelled) setSvg(null);
      }
    }
    if (code.trim().length > 8) {
      renderDiagram();
    }
    return () => {
      cancelled = true;
    };
  }, [code, id]);

  if (!svg) {
    return (
      <pre className="overflow-x-auto rounded-xl bg-[#171717] p-3 text-xs text-neutral-300">
        <code>{code}</code>
      </pre>
    );
  }

  return (
    <div
      className="my-3 overflow-x-auto rounded-xl border border-white/10 bg-[#171717] p-3"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export default function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-[#171717] prose-code:text-amber-300 prose-a:text-sky-400">
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            const raw = String(children).replace(/\n$/, "");
            if (match && match[1] === "mermaid") {
              return <MermaidBlock code={raw} />;
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

