"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  dismissOnboardingChecklist,
  getOnboardingChecklist,
  markOnboardingStoreShared,
  type OnboardingChecklist,
} from "@/lib/mart-api/dropshipper-portal-ux";

const STEP_LABELS: Record<string, string> = {
  add_email: "Add your email address",
  verified_payout: "Set up your payout account",
  first_product: "Add your first product from catalog",
  set_prices: "Set selling prices",
  go_live: "Publish your storefront (Go Live)",
  share_store_link: "Share your store link",
  first_order: "Receive your first order",
};

export function OnboardingChecklistCard() {
  const { tx } = useI18n();
  const [data, setData] = useState<OnboardingChecklist | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await getOnboardingChecklist();
        if (active) setData(res);
      } catch {
        /* ignore if unavailable */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (!data || data.dismissed || data.completed_count >= data.total_count) {
    return null;
  }

  async function handleShareStore() {
    if (!data?.store_slug) return;
    const url = `${window.location.origin}/s/${data.store_slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* ignore clipboard error */
    }
    try {
      const updated = await markOnboardingStoreShared();
      setData(updated);
    } catch {
      /* ignore */
    }
  }

  async function handleDismiss() {
    setBusy(true);
    try {
      const updated = await dismissOnboardingChecklist();
      setData(updated);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#0b5e56]/25 bg-gradient-to-br from-[#f2fbfa] to-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#0b5e56]">
            {tx("Quick Start Checklist")}
          </p>
          <h2 className="mt-0.5 text-base font-extrabold text-slate-900">
            {data.completed_count} / {data.total_count} {tx("steps completed")} ({data.percent}%)
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {data.help_video_url ? (
            <a
              href={data.help_video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#0b5e56]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b5e56] hover:bg-[#f2fbfa]"
            >
              <MaterialIcon name="play_circle" className="text-[16px]" />
              {tx("Watch Help Video")}
            </a>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDismiss()}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            {tx("Dismiss")}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-[#0b5e56] transition-all"
          style={{ width: `${data.percent}%` }}
        />
      </div>

      {/* Steps */}
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {data.steps.map((step) => {
          const label = tx(STEP_LABELS[step.key] ?? step.key);
          const isShare = step.key === "share_store_link" && Boolean(data.store_slug);
          return (
            <li
              key={step.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <MaterialIcon
                  name={step.completed ? "check_circle" : "radio_button_unchecked"}
                  className={
                    step.completed
                      ? "text-[18px] text-emerald-600"
                      : "text-[18px] text-slate-300"
                  }
                />
                <span
                  className={
                    step.completed
                      ? "font-medium text-slate-400 line-through"
                      : "font-semibold text-slate-800"
                  }
                >
                  {label}
                </span>
              </div>
              {!step.completed ? (
                isShare ? (
                  <button
                    type="button"
                    onClick={() => void handleShareStore()}
                    className="shrink-0 rounded-lg bg-[#0b5e56] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#094c45]"
                  >
                    {copied ? tx("Copied!") : tx("Copy Link")}
                  </button>
                ) : (
                  <Link
                    href={step.href}
                    className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {tx("Start")}
                  </Link>
                )
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
