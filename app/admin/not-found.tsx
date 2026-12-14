"use client";

import Link from "next/link";

import { useI18n } from "@/lib/i18n/provider";

export default function AdminNotFound() {
  const { tx } = useI18n();

  return (
    <main className="flex min-h-[60vh] flex-1 items-center justify-center px-4 py-16 text-slate-950">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-indigo-600">{tx("৪০৪")}</p>
        <h1 className="mt-2 text-2xl font-semibold">{tx("পেজটি পাওয়া যায়নি")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {tx("লিংকটি বদলে গেছে, অথবা এই পেজ আর নেই।")}
        </p>
        <Link
          href="/admin"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {tx("অ্যাডমিন ড্যাশবোর্ডে ফিরুন")}
        </Link>
      </div>
    </main>
  );
}
