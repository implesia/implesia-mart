"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  getAdminOrderRisk,
  getPartnerOrderRisk,
  type OrderRiskAssessment,
  type RiskLevel,
} from "@/lib/mart-api/order-risk";
import { cn } from "@/lib/utils";

const BADGE_STYLES: Record<RiskLevel, { pill: string; icon: string; en: string; bn: string }> = {
  low: {
    pill: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    icon: "verified_user",
    en: "Low Risk",
    bn: "কম ঝুঁকি",
  },
  medium: {
    pill: "bg-amber-50 text-amber-800 ring-amber-200",
    icon: "warning",
    en: "Medium Risk",
    bn: "মাঝারি ঝুঁকি",
  },
  high: {
    pill: "bg-rose-50 text-rose-800 ring-rose-200",
    icon: "gpp_bad",
    en: "High Risk",
    bn: "উচ্চ ঝুঁকি",
  },
  unknown: {
    pill: "bg-slate-100 text-slate-700 ring-slate-200",
    icon: "help_outline",
    en: "Unknown",
    bn: "তথ্য নেই",
  },
};

const FALLBACK_UNKNOWN: OrderRiskAssessment = {
  riskLevel: "unknown",
  isNewCustomer: false,
  callFirst: false,
  advanceRequired: false,
  reasonsBn: ["ঝুঁকির তথ্য এখন পাওয়া যায়নি — অর্ডার স্বাভাবিকভাবে চালিয়ে যান"],
  reasonsEn: ["Risk check unavailable right now — proceed normally"],
  ownDb: {
    totalOrders: 0,
    delivered: 0,
    returned: 0,
    cancelled: 0,
    successRatio: null,
    totalOrders90d: 0,
    delivered90d: 0,
    returned90d: 0,
    cancelled90d: 0,
    successRatio90d: null,
    ordersLast24h: 0,
  },
  courierSuccessRate: null,
  courierFinishedParcels: 0,
  courierCheckedAt: null,
};

type Props = {
  phone: string;
  mode: "admin" | "partner";
  compact?: boolean;
};

/**
 * Unified async risk badge + expandable "Why" reasons + "Call first" warning banner.
 * Always fails open to "unknown" if the lookup fails or times out so orders are never blocked.
 */
export function OrderRiskBadge({ phone, mode, compact = false }: Props) {
  const { tx, locale } = useI18n();
  const trimmed = phone.trim();
  const [state, setState] = useState<{
    phone: string;
    data: OrderRiskAssessment | null;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (trimmed.length < 10) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const fetcher = mode === "admin" ? getAdminOrderRisk : getPartnerOrderRisk;
      void fetcher(trimmed, false)
        .then((data) => {
          if (!cancelled) setState({ phone: trimmed, data });
        })
        .catch(() => {
          if (!cancelled) setState({ phone: trimmed, data: FALLBACK_UNKNOWN });
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, mode]);

  if (trimmed.length < 10) return null;

  if (!state || state.phone !== trimmed) {
    return (
      <div
        className="inline-flex h-6 w-28 animate-pulse items-center rounded-full bg-slate-200/80"
        aria-label={tx("Checking customer risk...")}
      />
    );
  }

  const data = state.data ?? FALLBACK_UNKNOWN;
  const style = BADGE_STYLES[data.riskLevel];
  const reasons = locale === "bn" ? data.reasonsBn : data.reasonsEn;
  const badgeLabel = locale === "bn" ? style.bn : style.en;

  return (
    <div className={cn("space-y-1.5", compact ? "text-[11px]" : "text-xs")}>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset",
            style.pill,
          )}
        >
          <MaterialIcon name={style.icon} className="text-[14px]" />
          {badgeLabel}
        </span>

        {reasons.length > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 hover:underline"
          >
            {expanded ? tx("Hide why") : tx("Why?")}
            <MaterialIcon
              name={expanded ? "expand_less" : "expand_more"}
              className="text-[14px]"
            />
          </button>
        ) : null}
      </div>

      {data.callFirst ? (
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold",
            data.riskLevel === "high"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-amber-200 bg-amber-50 text-amber-800",
          )}
        >
          <MaterialIcon name="call" className="text-[15px] shrink-0" />
          <span>{tx("Call the customer first before confirming")}</span>
        </div>
      ) : null}

      {data.advanceRequired ? (
        <div className="flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-900">
          <MaterialIcon name="payments" className="text-[15px] shrink-0" />
          <span>{tx("Advance delivery charge required before confirm")}</span>
        </div>
      ) : null}

      {expanded ? (
        <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-700 shadow-2xs">
          <ul className="list-disc space-y-1 pl-4">
            {reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
            <span>
              {tx("Lifetime")}: {data.ownDb.delivered}/{data.ownDb.totalOrders}{" "}
              {tx("delivered")} · {data.ownDb.returned} {tx("returned")} ·{" "}
              {data.ownDb.cancelled} {tx("cancelled")}
            </span>
            {data.ownDb.ordersLast24h > 0 ? (
              <span>
                {tx("Last 24h")}: {data.ownDb.ordersLast24h}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
