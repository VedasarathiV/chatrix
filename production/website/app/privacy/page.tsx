import Link from "next/link";

export const metadata = { title: "Privacy Policy — Chatrix" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-[#f8fafc] px-6 py-14 text-[#0f172a]">
      <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-[#64748b]">Updated 9 Dec 2026 · DigiMartrix Technologies</p>
      <div className="mt-8 space-y-6 text-sm leading-7 text-[#334155]">
        <section>
          <h2 className="text-base font-bold text-[#0f172a]">1. Local Edition</h2>
          <p className="mt-1">
            When you run Chatrix Local, conversations, saved memories, and uploaded study files stay in your own
            local MongoDB database (`local/data-node`). No data is sent to DigiMartrix servers.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-[#0f172a]">2. API Keys &amp; Third-Party Model Providers</h2>
          <p className="mt-1">
            Prompts routed through `key-router` are sent only to the providers you configure (e.g., Groq, Google Gemini,
            Cerebras, OpenRouter, Mistral, or local Ollama).
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-[#0f172a]">3. Contact</h2>
          <p className="mt-1">Questions: support@digimartrix.com</p>
        </section>
      </div>
      <div className="mt-10 flex gap-5 text-sm font-medium text-[#475569]">
        <Link href="/" className="hover:underline">← Back home</Link>
        <Link href="/terms" className="hover:underline">Terms</Link>
      </div>
    </main>
  );
}

