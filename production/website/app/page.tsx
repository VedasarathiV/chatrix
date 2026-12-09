import Image from "next/image";
import Link from "next/link";
import HeroInteractiveRouter from "@/components/HeroInteractiveRouter";
import MotionReveal from "@/components/MotionReveal";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Code2,
  Cpu,
  FileText,
  Github,
  GraduationCap,
  KeyRound,
  Layers,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";

const activeTickerProviders = [
  "Google Gemini 2.5 Flash · 200 OK",
  "Cloudflare Llama 3.3 70B · 200 OK",
  "NVIDIA Nemotron 3.5 120B · 200 OK",
  "Cohere Command-A · 200 OK",
  "OpenRouter Free Tier · 200 OK",
  "OpenAI / DeepSeek / xAI BYOK · Ready",
  "Custom /v1/chat/completions · Ready",
];

const chatHref = "/chat";

const routerPillars = [
  {
    icon: KeyRound,
    number: "01",
    title: "Multi-key pools across 8 providers",
    copy: "Stack comma-separated free keys for Groq, Google Gemini, Cerebras, OpenRouter, Mistral, NVIDIA, and HuggingFace behind one OpenAI-compatible /v1 endpoint.",
  },
  {
    icon: RefreshCw,
    number: "02",
    title: "Instant 429 & 401 auto-swap",
    copy: "When a key hits a rate limit or quota cap, Chatrix places it in cooldown and transparently retries the same prompt on the next healthy key or provider.",
  },
  {
    icon: Terminal,
    number: "03",
    title: "Zero-key local Ollama fallback",
    copy: "Studying offline on campus or in a hostel? Enable local Ollama (127.0.0.1:11434) so your study workspace keeps running without internet or cloud keys.",
  },
  {
    icon: Layers,
    number: "04",
    title: "Grounded in your own files",
    copy: "Upload lecture slides, lab manuals, and question banks for extracted context—plus optional pgvector RAG citations in the hosted stack.",
  },
];

const studySkills = [
  {
    icon: GraduationCap,
    tag: "Concept Tutor",
    title: "Intuition before formulas",
    copy: "Step-by-step derivations, real-world analogies, worked examples, and English/Tamil/Tanglish clarity.",
  },
  {
    icon: BookOpen,
    tag: "Exam Prep",
    title: "Flashcards & 2/16-mark drills",
    copy: "Active-recall Q&A cards and structured university exam outlines built from your uploaded notes.",
  },
  {
    icon: Code2,
    tag: "Lab Debugger",
    title: "Socratic code & SQL help",
    copy: "Pinpoints bugs in C, Python, Java, or SQL, explains why they fail, and checks Big-O edge cases.",
  },
  {
    icon: FileText,
    tag: "Paper Reader",
    title: "Summaries & IEEE citations",
    copy: "Extracts methodology, datasets, limitations, and clean IEEE/APA references without inventing DOIs.",
  },
  {
    icon: Sparkles,
    tag: "Course & Video Finder",
    title: "YouTube, NPTEL & 4-week plans",
    copy: "Curated free YouTube playlists and NPTEL lectures in English or Tamil with week-by-week roadmaps.",
  },
  {
    icon: ShieldCheck,
    tag: "Student ID Perks",
    title: "Free pro tools via College ID",
    copy: "Step-by-step guide to unlock GitHub Student Pack, JetBrains Pro, Figma Education, Notion, and Cloud credits.",
  },
];

export const metadata = {
  title: "Chatrix — Open-Source AI Study Workspace by DigiMartrix",
  description:
    "Open-source AI study workspace with automatic free API-key swapping (Groq, Gemini, Cerebras, OpenRouter, Ollama), study skills, and document grounding.",
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[#e2e8f0]/90 bg-white/85 backdrop-blur-md">
        <div className="flex w-full items-center justify-between gap-4 px-6 py-4 sm:px-10 lg:px-14 xl:px-20">
          <Link href="/" aria-label="Chatrix home" className="inline-flex items-center gap-2.5">
            <Image
              src="/chatrix-logo.png"
              width={216}
              height={72}
              alt="Chatrix"
              priority
              className="h-12 w-auto object-contain"
            />
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-4">
            <a
              href="#auto-router"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#f1f5f9] hover:text-[#0f172a] md:inline-flex"
            >
              Auto Key-Swap
            </a>
            <a
              href="#study-skills"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#f1f5f9] hover:text-[#0f172a] md:inline-flex"
            >
              Study Skills
            </a>
            <Link
              href="/docs"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#f1f5f9] hover:text-[#0f172a] sm:inline-flex"
            >
              Docs
            </Link>
            <Link
              href="/chat?signin=1"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[#cbd5e1] bg-white px-4 py-2 text-sm font-semibold text-[#0f172a] transition hover:bg-[#f1f5f9]"
            >
              Sign in
            </Link>
            <a
              href={chatHref}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#173b5e]"
            >
              Open Chatrix <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </nav>
        </div>
      </header>

      {/* Above-the-fold Hero */}
      <section
        className="bg-tech-grid relative overflow-hidden"
        aria-labelledby="hero-title"
      >
        <div className="pointer-events-none absolute -top-28 right-0 h-80 w-80 rounded-full bg-[#fef3c7]/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-0 h-72 w-72 rounded-full bg-[#dbeafe]/60 blur-3xl" />

        <div className="relative grid w-full items-center gap-12 px-6 pb-16 pt-14 sm:px-10 lg:grid-cols-[1.12fr_.88fr] lg:px-14 lg:pb-20 lg:pt-20 xl:px-20">
          <MotionReveal>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#cbd5e1] bg-white/90 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#334155] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#10b981] animate-pulse" />
              Open Source · Free + Paid BYOK · Student Edition
            </p>
            <h1
              id="hero-title"
              className="mt-6 max-w-3xl text-balance text-4xl font-bold leading-[1.06] tracking-tight text-[#0f172a] sm:text-5xl lg:text-[3.75rem]"
            >
              Study smarter with every AI model — zero rate-limit walls.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#475569] sm:text-lg">
              Chatrix is an open-source AI workspace and FreeLLMAPI-style router. Use our hidden hosted pool free daily,
              stack your own free or paid API keys (Gemini, Cloudflare, NVIDIA, Cohere, OpenAI, DeepSeek), or create a
              unified <code className="rounded bg-white px-1.5 py-0.5 text-sm font-semibold text-[#0f2942]">/api/v1</code> endpoint.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={chatHref}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#f59e0b] px-6 py-3 text-sm font-bold text-[#0f172a] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:brightness-95"
              >
                Open Chatrix <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <a
                href="#custom-endpoint"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#cbd5e1] bg-white px-5 py-3 text-sm font-semibold text-[#1e293b] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#f1f5f9]"
              >
                Create Custom Endpoint <ArrowDown className="h-4 w-4" aria-hidden />
              </a>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#64748b]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#0f2942]" aria-hidden />
                Personal keys stay in your browser only
              </span>
              <span>Google Sign-In · Cross-device Neon sync</span>
            </div>
          </MotionReveal>

          {/* Interactive Animated Product Preview Card */}
          <MotionReveal delayMs={120} className="w-full animate-float-slow">
            <HeroInteractiveRouter />
          </MotionReveal>
        </div>

        {/* Live Provider Ticker */}
        <div className="relative overflow-hidden border-y border-[#e2e8f0] bg-white/90 py-3">
          <div className="animate-marquee gap-4 px-4">
            {[...activeTickerProviders, ...activeTickerProviders].map((label, i) => (
              <span
                key={`${label}-${i}`}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-1 text-xs font-medium text-[#334155]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Auto Key-Swap Section */}
      <section id="auto-router" className="border-y border-[#e2e8f0] bg-white">
        <div className="w-full px-6 py-16 sm:px-10 lg:px-14 xl:px-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#92400e]">
              FreeLLMAPI-Style Architecture
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0f172a]">
              One endpoint. Automatic key &amp; provider failover.
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#475569]">
              Every student hits free-tier rate limits right before exams. Chatrix&apos;s built-in{" "}
              <code className="rounded bg-[#f1f5f9] px-1.5 py-0.5 text-xs">key-router</code> rotates healthy keys and
              fails over across providers automatically.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {routerPillars.map(({ icon: Icon, number, title, copy }, idx) => (
              <MotionReveal key={number} delayMs={idx * 70}>
                <article className="h-full rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#cbd5e1] hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fef3c7] text-[#92400e]">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#64748b]">{number}</span>
                  </div>
                  <h3 className="mt-5 text-base font-bold text-[#0f172a]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#475569]">{copy}</p>
                </article>
              </MotionReveal>
            ))}
          </div>
        </div>
      </section>

      {/* FreeLLMAPI-Style Custom Endpoint Section */}
      <section id="custom-endpoint" className="border-b border-[#e2e8f0] bg-[#0f172a] text-white">
        <div className="grid w-full items-center gap-10 px-6 py-16 sm:px-10 lg:grid-cols-2 lg:px-14 xl:px-20">
          <MotionReveal>
            <p className="text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
              FreeLLMAPI-Compatible Gateway
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
              Create your own OpenAI-compatible endpoint in 1 click.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Point Cursor, Continue.dev, Python, or your own project to Chatrix&apos;s unified{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-[#fbbf24]">/api/v1/chat/completions</code>{" "}
              endpoint. Pass your own free/paid key or use a Chatrix virtual key (<code className="text-slate-200">cx-...</code>)
              with automatic 429 failover.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/chat"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-[#0f172a] transition hover:brightness-95"
              >
                Generate Endpoint Key <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/docs"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Read API Docs
              </Link>
            </div>
          </MotionReveal>

          <MotionReveal delayMs={120}>
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#1e293b] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs text-slate-300">
                <span className="font-mono font-semibold text-[#fbbf24]">POST /api/v1/chat/completions</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  OpenAI SDK Ready
                </span>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-200">
{`curl https://chatrix-ai-app.vercel.app/api/v1/chat/completions \\
  -H "Authorization: Bearer cx-student-key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "auto",
    "messages": [{"role": "user", "content": "Explain Deadlock in 2-mark format"}]
  }'`}
              </pre>
            </div>
          </MotionReveal>
        </div>
      </section>

      {/* Student Study Skills Section */}
      <section id="study-skills" className="w-full px-6 py-16 sm:px-10 lg:px-14 xl:px-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#92400e]">Built for Learning</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0f172a]">
            Bundled Student Study Skills
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#475569]">
            Purpose-built workflows for engineering, science, and degree students—not generic chatbot boilerplate.
          </p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {studySkills.map(({ icon: Icon, tag, title, copy }, idx) => (
            <MotionReveal key={tag} delayMs={idx * 60}>
              <article className="h-full rounded-2xl border border-[#e2e8f0] bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#cbd5e1] hover:shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fef3c7] text-[#92400e]">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-xs font-semibold text-[#475569]">
                    {tag}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-bold text-[#0f172a]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#475569]">{copy}</p>
              </article>
            </MotionReveal>
          ))}
        </div>
      </section>

      {/* Editions */}
      <section id="editions" className="border-t border-[#e2e8f0] bg-white">
        <div className="w-full px-6 py-16 sm:px-10 lg:px-14 xl:px-20">
          <div className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-2xl border border-[#cbd5e1] bg-[#f8fafc] p-7">
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-[#0f2942]">
                <Monitor className="h-4 w-4 text-[#d97706]" aria-hidden />
                Local Study Edition
              </div>
              <h3 className="mt-4 text-2xl font-bold tracking-tight">Run on your laptop with zero lock-in</h3>
              <p className="mt-2 text-sm leading-6 text-[#475569]">
                Starts directly into your study workspace. Connect local Ollama models or stack multiple free Groq,
                Gemini, and OpenRouter keys through <code className="rounded bg-white px-1.5 py-0.5 text-xs">key-router</code>.
              </p>
              <Link
                href="/docs#local"
                className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0f2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173b5e]"
              >
                Local setup guide <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </article>

            <article className="rounded-2xl border border-[#cbd5e1] bg-white p-7">
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-[#0f2942]">
                <Cpu className="h-4 w-4 text-[#d97706]" aria-hidden />
                Production Campus Stack
              </div>
              <h3 className="mt-4 text-2xl font-bold tracking-tight">Self-host for your college or study group</h3>
              <p className="mt-2 text-sm leading-6 text-[#475569]">
                Deploy with Docker Compose, Caddy HTTPS, PostgreSQL vector RAG, and the shared auto-swapping key pool
                for your entire department.
              </p>
              <Link
                href="/docs#cloud"
                className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#cbd5e1] bg-white px-5 py-2.5 text-sm font-semibold text-[#0f172a] hover:bg-[#f1f5f9]"
              >
                Production setup guide <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </article>
          </div>

          <footer className="mt-14 flex flex-col gap-4 border-t border-[#e2e8f0] pt-6 text-xs text-[#64748b] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="https://github.com/digimartrix/chatrix-chatbot"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium hover:text-[#0f172a]"
              >
                <Github className="h-4 w-4" aria-hidden /> GitHub (MIT)
              </a>
              <Link href="/docs" className="hover:text-[#0f172a] hover:underline">
                Docs
              </Link>
              <Link href="/privacy" className="hover:text-[#0f172a] hover:underline">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-[#0f172a] hover:underline">
                Terms
              </Link>
              <Link href="/contact" className="hover:text-[#0f172a] hover:underline">
                Contact
              </Link>
            </div>
            <div className="inline-flex items-center gap-2.5 text-[#475569]">
              <span>Built by</span>
              <a
                href="https://digimartrix.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-semibold text-[#0f172a] hover:underline"
              >
                <Image
                  src="/digimartrix_logo.png"
                  width={28}
                  height={28}
                  alt="DigiMartrix"
                  className="h-7 w-7 rounded-full border border-[#cbd5e1] object-cover"
                />
                DigiMartrix Technologies
              </a>
            </div>
          </footer>
        </div>
      </section>
    </main>
  );
}
