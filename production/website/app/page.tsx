import Image from "next/image";
import Link from "next/link";
import HeroInteractiveRouter from "@/components/HeroInteractiveRouter";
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
      {/* Header */}
      <header className="border-b border-[#e2e8f0] bg-white">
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
        className="grid w-full items-center gap-12 px-6 pb-20 pt-14 sm:px-10 lg:grid-cols-[1.15fr_.85fr] lg:px-14 lg:pb-24 lg:pt-20 xl:px-20"
        aria-labelledby="hero-title"
      >
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-[#cbd5e1] bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#334155]">
            <Github className="h-3.5 w-3.5 text-[#d97706]" aria-hidden />
            Open Source · Student Study Edition
          </p>
          <h1
            id="hero-title"
            className="mt-6 max-w-3xl text-balance text-4xl font-bold leading-[1.08] tracking-tight text-[#0f172a] sm:text-5xl lg:text-[3.75rem]"
          >
            Study smarter with every free AI model — zero rate-limit walls.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#475569] sm:text-lg">
            Chatrix is an open-source AI workspace built for students and self-hosters. Stack free API keys from Groq,
            Gemini, Cerebras, and OpenRouter—when one hits a limit, Chatrix swaps automatically so your study session
            never stops.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={chatHref}
              className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#f59e0b] px-6 py-3 text-sm font-bold text-[#0f172a] transition hover:brightness-95"
            >
              Open Chatrix <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
            <a
              href="#auto-router"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#cbd5e1] bg-white px-5 py-3 text-sm font-semibold text-[#1e293b] transition hover:bg-[#f1f5f9]"
            >
              How key-swapping works <ArrowDown className="h-4 w-4" aria-hidden />
            </a>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#64748b]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0f2942]" aria-hidden />
              No account required in Local Edition
            </span>
            <span>MIT-licensed · Works offline with Ollama</span>
          </div>
        </div>

        {/* Interactive Product Preview Card */}
        <div className="w-full">
          <HeroInteractiveRouter />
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
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {routerPillars.map(({ icon: Icon, number, title, copy }) => (
              <article key={number} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fef3c7] text-[#92400e]">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#64748b]">{number}</span>
                </div>
                <h3 className="mt-5 text-base font-bold text-[#0f172a]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#475569]">{copy}</p>
              </article>
            ))}
          </div>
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
          {studySkills.map(({ icon: Icon, tag, title, copy }) => (
            <article key={tag} className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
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
