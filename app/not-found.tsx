"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import {
  COOKIE,
  parseLocale,
  readCookieValue,
  type Locale,
} from "@/lib/i18n/locale";
import { phrase } from "@/lib/i18n/translate";

function readClientLocale(isAdmin: boolean): Locale {
  if (typeof document === "undefined") return isAdmin ? "en" : "bn";
  const primary = parseLocale(
    readCookieValue(isAdmin ? COOKIE.admin : COOKIE.portal),
  );
  if (primary) return primary;
  const fallback = parseLocale(readCookieValue(COOKIE.last));
  if (fallback) return fallback;
  return isAdmin ? "en" : "bn";
}

function subscribeNoop() {
  return () => {};
}

// Root not-found is vinext's NotFoundBoundary fallback on every route, including
// cacheable /s/[slug] pages. Reading the request (headers, cookies, or connection)
// here marks those pages dynamic, and response admission answers no-store.
// usePathname() + client cookie snapshot keeps ISR intact while respecting BN/EN.
export default function NotFound() {
  const path = usePathname() ?? "";
  const isAdmin = path.startsWith("/admin");
  const product = path.startsWith("/products/");
  const locale = useSyncExternalStore(
    subscribeNoop,
    () => readClientLocale(isAdmin),
    () => (isAdmin ? "en" : "bn"),
  );
  const tx = (src: string) => phrase(locale, src);

  return (
    <main className="force-light flex flex-1 items-center justify-center bg-[#f5f6f8] px-4 py-16 text-neutral-950">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-[#0b5e56]">{tx("৪০৪")}</p>
        <h1 className="mt-2 text-2xl font-semibold">
          {product
            ? tx("এই পণ্যটি এখন আর পাওয়া যাচ্ছে না")
            : tx("পেজটি পাওয়া যায়নি")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          {product
            ? tx("প্রোডাক্টটি সরানো হয়েছে, অথবা লিংকটি সঠিক নয়।")
            : tx("লিংকটি বদলে গেছে, অথবা এই পেজ আর নেই।")}
        </p>
        <Link
          href={isAdmin ? "/admin" : product ? "/products" : "/"}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#2bc0b5] px-5 text-sm font-semibold text-[#042422]"
        >
          {isAdmin
            ? tx("অ্যাডমিন ড্যাশবোর্ডে ফিরুন")
            : product
              ? tx("সব পণ্য দেখুন")
              : tx("হোমে ফিরুন")}
        </Link>
      </div>
    </main>
  );
}
