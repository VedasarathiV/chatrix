import Link from "next/link";

export const metadata = { title: "Terms of Use — Chatrix" };

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-[#f8fafc] px-6 py-14 text-[#0f172a]">
      <h1 className="text-3xl font-bold tracking-tight">Terms of Use</h1>
      <p className="mt-2 text-sm text-[#64748b]">Updated 9 Dec 2026 · MIT Open-Source Software</p>
      <div className="mt-8 space-y-6 text-sm leading-7 text-[#334155]">
        <section>
          <h2 className="text-base font-bold text-[#0f172a]">1. Open-Source License</h2>
          <p className="mt-1">
            Chatrix is released under the MIT License. You may self-host, modify, and use it for personal study or
            institutional deployments while preserving third-party license notices.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-[#0f172a]">2. Academic Integrity</h2>
          <p className="mt-1">
            AI responses are intended as study aids—always verify formulas, citations, and exam answers against your
            course textbook and syllabus.
          </p>
        </section>
      </div>
      <div className="mt-10 flex gap-5 text-sm font-medium text-[#475569]">
        <Link href="/" className="hover:underline">← Back home</Link>
        <Link href="/privacy" className="hover:underline">Privacy</Link>
      </div>
    </main>
  );
}

