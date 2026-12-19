"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";

const SUITE_TABS = [
  { href: "/dropshipper/storefront", labelEn: "Overview", labelBn: "ওভারভিউ", icon: "storefront" },
  { href: "/dropshipper/storefront/customize", labelEn: "Customize", labelBn: "কাস্টমাইজ", icon: "palette" },
  { href: "/dropshipper/storefront/pages", labelEn: "Pages", labelBn: "পেজ", icon: "article" },
  { href: "/dropshipper/storefront/navigation", labelEn: "Navigation", labelBn: "নেভিগেশন", icon: "menu" },
  { href: "/dropshipper/storefront/domain", labelEn: "Domain", labelBn: "ডোমেইন", icon: "language" },
  { href: "/dropshipper/storefront/seo", labelEn: "SEO & Pixels", labelBn: "SEO ও পিক্সেল", icon: "monitoring" },
] as const;

export function StorefrontSuiteBar() {
  const pathname = usePathname();
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const { storeSlug, storePublished } = useDropshipperPortal();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
      <nav aria-label="Storefront suite navigation" className="flex flex-wrap items-center gap-1">
        {SUITE_TABS.map((tab) => {
          const active =
            tab.href === "/dropshipper/storefront"
              ? pathname === tab.href
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                active
                  ? "bg-[#0b5e56] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <MaterialIcon name={tab.icon} className="text-[15px]" />
              {isBn ? tab.labelBn : tab.labelEn}
            </Link>
          );
        })}
      </nav>

      {storeSlug ? (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold",
              storePublished
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                storePublished ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
            {storePublished ? (isBn ? "লাইভ" : "Live") : isBn ? "ড্রাফট" : "Draft"}
          </span>
          <Link
            href={`/preview/store/${encodeURIComponent(storeSlug)}`}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="visibility" className="text-[14px]" />
            {isBn ? "প্রিভিউ" : "Preview"}
          </Link>
          {storePublished ? (
            <Link
              href={`/s/${encodeURIComponent(storeSlug)}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
            >
              <MaterialIcon name="open_in_new" className="text-[14px]" />
              {isBn ? "লাইভ স্টোর" : "Live Store"}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
