import Link from "next/link";
import { ArrowRight, Check, PanelsTopLeft } from "lucide-react";
import Header from "@/components/Header";

type MarketingPageProps = {
  title: string;
  description: string;
  bullets: string[];
};

export default function MarketingPage({ title, description, bullets }: MarketingPageProps) {
  return (
    <div className="min-h-dvh bg-[#171717] text-white">
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-16 md:px-8 md:pt-24">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/40"><PanelsTopLeft className="h-4 w-4" /> Chatrix workspace</div>
        <h1 className="mt-5 max-w-4xl text-4xl font-semibold tracking-[-0.045em] md:text-6xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-base leading-8 text-white/55 md:text-lg">{description}</p>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {bullets.map((bullet, index) => (
            <div key={bullet} className="group min-h-40 rounded-2xl border border-white/10 bg-[#202020] p-6 transition-colors hover:border-white/20 hover:bg-[#252525]">
              <div className="flex items-center justify-between"><span className="text-xs font-medium text-white/35">0{index + 1}</span><Check className="h-4 w-4 text-white/50" /></div>
              <h2 className="mt-8 max-w-sm text-lg font-medium tracking-tight text-white/85">{bullet}</h2>
            </div>
          ))}
        </div>
        <Link href="/chat" className="mt-10 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#171717] hover:bg-white/85">Open Chatrix <ArrowRight className="h-4 w-4" /></Link>
      </main>
    </div>
  );
}
