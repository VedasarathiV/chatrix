"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { v1GetMe, type V1User } from "@/lib/api-client";

const AUTH_TOKEN_STORAGE = "chatrix_auth_token_v1";

export default function HomeAuthButton() {
  const [user, setUser] = useState<V1User | null>(null);

  useEffect(() => {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_STORAGE);
      if (!token) return;
      v1GetMe(token)
        .then((u) => setUser(u))
        .catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);

  if (user) {
    return (
      <Link
        href="/chat"
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0f172a] transition hover:bg-[#f1f5f9]"
        title={`Signed in as ${user.email}`}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0f2942] text-[10px] font-bold text-white">
          {user.full_name.slice(0, 2).toUpperCase()}
        </span>
        <span className="hidden max-w-[140px] truncate sm:inline">{user.full_name}</span>
      </Link>
    );
  }

  return (
    <Link
      href="/chat?signin=1"
      className="inline-flex min-h-[40px] items-center rounded-xl border border-[#cbd5e1] bg-white px-4 py-2 text-sm font-semibold text-[#0f172a] transition hover:bg-[#f1f5f9]"
    >
      Sign in
    </Link>
  );
}

