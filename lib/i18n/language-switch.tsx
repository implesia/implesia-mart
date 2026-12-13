"use client";

import { cn } from "@/lib/utils";

import { useI18n } from "./provider";

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div
      className={cn(
        "inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-slate-200 bg-white px-1 text-xs font-semibold text-slate-600",
        className,
      )}
      role="group"
      aria-label={t("switchLabel")}
    >
      <button
        type="button"
        onClick={() => setLocale("bn")}
        aria-pressed={locale === "bn"}
        className={cn(
          "whitespace-nowrap rounded-full px-2 py-1",
          locale === "bn" ? "bg-[#042422] text-white" : "hover:text-slate-900",
        )}
      >
        বাংলা
      </button>
      <span className="px-0.5 text-slate-300" aria-hidden>
        |
      </span>
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        className={cn(
          "whitespace-nowrap rounded-full px-2 py-1",
          locale === "en" ? "bg-[#042422] text-white" : "hover:text-slate-900",
        )}
      >
        EN
      </button>
    </div>
  );
}
