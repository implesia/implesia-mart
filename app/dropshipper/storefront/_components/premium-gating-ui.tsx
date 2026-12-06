"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  getPartnerGraceStatus,
  type PartnerGraceStatus,
} from "@/lib/storefront-engine/builder-api";

export function PremiumGraceBanner() {
  const { tx } = useI18n();
  const [status, setStatus] = useState<PartnerGraceStatus | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await getPartnerGraceStatus();
        if (active) setStatus(res);
      } catch {
        /* non-blocking banner */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (!status) return null;

  if (status.in_grace && status.grace_ends_at) {
    const endDate = new Date(status.grace_ends_at).toLocaleDateString("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        <div className="flex items-start gap-2.5">
          <MaterialIcon name="warning" className="mt-0.5 text-[18px] text-amber-600" />
          <div>
            <p className="font-extrabold">
              প্রিমিয়াম টেমপ্লেট গ্রেস পিরিয়ড ({status.days_remaining} দিন বাকি)
            </p>
            <p className="mt-0.5 text-amber-900">
              {endDate}-এর মধ্যে Business প্ল্যান নবায়ন না করলে আপনার স্টোর নিরাপদে ফ্রি টেমপ্লেটে
              চলে যাবে (কোনো ডেটা বা পেজ মুছবে না)।
            </p>
          </div>
        </div>
        <Link
          href="/dropshipper/billing"
          className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
        >
          {tx("Upgrade to Business")}
        </Link>
      </div>
    );
  }

  if (status.downgraded_from_template_key && !status.can_use_premium) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-800">
        <div className="flex items-start gap-2.5">
          <MaterialIcon name="info" className="mt-0.5 text-[18px] text-[#0b5e56]" />
          <div>
            <p className="font-bold">
              আপনার প্রিমিয়াম টেমপ্লেট ({status.downgraded_from_template_key}) ও কাস্টম পেজগুলো সংরক্ষিত আছে
            </p>
            <p className="mt-0.5 text-slate-600">
              আবার Business প্ল্যানে আপগ্রেড করলেই আগের টেমপ্লেট ও কাস্টম পেজ স্বয়ংক্রিয়ভাবে ফিরে আসবে।
            </p>
          </div>
        </div>
        <Link
          href="/dropshipper/billing"
          className="shrink-0 rounded-xl bg-[#0b5e56] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
        >
          {tx("Upgrade to Business")}
        </Link>
      </div>
    );
  }

  return null;
}

export function BusinessUpgradeModal({
  open,
  onClose,
  featureLabel = "Premium Templates & Custom Pages",
}: {
  open: boolean;
  onClose: () => void;
  featureLabel?: string;
}) {
  const { tx } = useI18n();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
              Business Plan
            </span>
            <h2 className="mt-1 text-base font-extrabold text-slate-900">
              {tx("Unlock")} {featureLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2">ফিচার</th>
                <th className="px-3 py-2 text-center">Starter / Growth</th>
                <th className="px-3 py-2 text-center font-bold text-[#0b5e56]">Business</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-3 py-2 font-medium">৩টি ফ্রি টেমপ্লেট</td>
                <td className="px-3 py-2 text-center">✓</td>
                <td className="px-3 py-2 text-center font-bold text-[#0b5e56]">✓</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">Mega Store + Brand Showcase (মাল্টি-পেজ)</td>
                <td className="px-3 py-2 text-center text-slate-400">—</td>
                <td className="px-3 py-2 text-center font-bold text-[#0b5e56]">✓</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">আনলিমিটেড কাস্টম পেজ (/p/...)</td>
                <td className="px-3 py-2 text-center text-slate-400">—</td>
                <td className="px-3 py-2 text-center font-bold text-[#0b5e56]">✓</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">কাস্টম ডোমেইন ও White-label</td>
                <td className="px-3 py-2 text-center text-slate-400">—</td>
                <td className="px-3 py-2 text-center font-bold text-[#0b5e56]">✓</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            {tx("Close")}
          </button>
          <Link
            href="/dropshipper/billing"
            className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
          >
            {tx("Upgrade to Business")}
          </Link>
        </div>
      </div>
    </div>
  );
}
