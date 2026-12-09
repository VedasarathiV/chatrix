"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bot, BookOpen, CreditCard, Grid2X2, MessageSquare } from "lucide-react";

const links = [
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/solutions", label: "Features", icon: Grid2X2 },
  { href: "/use-cases", label: "Use cases", icon: Bot },
  { href: "/docs", label: "Docs", icon: BookOpen },
  { href: "/pricing", label: "Pricing", icon: CreditCard },
];

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="flex flex-wrap items-center gap-4 border-b border-white/10 px-5 py-4 md:px-8">
      <Link href="/" className="inline-flex items-center rounded-lg bg-white px-2.5 py-1.5" aria-label="Chatrix home">
        <Image src="/chatrix-logo.png" width={174} height={58} alt="Chatrix" className="h-8 w-auto" />
      </Link>
      <nav aria-label="Main navigation" className="order-3 flex w-full items-center gap-1 overflow-x-auto md:order-2 md:ml-8 md:w-auto">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${pathname === href ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}>
            <Icon className="h-4 w-4" />{label}
          </Link>
        ))}
      </nav>
      <Link href="/chat" className="order-2 ml-auto inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-[#171717] transition hover:bg-white/85 md:order-3">
        Open workspace <ArrowUpRight className="h-4 w-4" />
      </Link>
    </header>
  );
}
