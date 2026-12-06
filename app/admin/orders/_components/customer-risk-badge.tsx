"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  RISK_TONE_CLASS,
  courierRiskBadge,
  customerReportHref,
  customerRiskSummary,
  type CourierRiskLevel,
  type CustomerReport,
} from "@/lib/admin/customer-report";
import { normalizeBdPhone } from "@/lib/admin/orders-desk";
import { getCustomerReport } from "@/lib/mart-api/customer-report";
import { OrderRiskBadge } from "@/components/orders/order-risk-badge";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const LOOKUP_DELAY_MS = 400;

export function RiskBadge({ level }: { level: CourierRiskLevel }) {
  const badge = courierRiskBadge(level);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        RISK_TONE_CLASS[badge.tone],
      )}
    >
      {badge.label}
    </span>
  );
}

/**
 * Past orders, success rate, and unified risk assessment.
 * A failed lookup renders fail-open unknown and never disables the surrounding form.
 */
export function CustomerRiskBadge({ phone }: { phone: string }) {
  const { tx } = useI18n();
  const normalized = normalizeBdPhone(phone);
  const [loaded, setLoaded] = useState<{ phone: string; report: CustomerReport | null } | null>(null);

  useEffect(() => {
    if (!normalized) return;
    let cancelled = false;
    const handle = window.setTimeout(() => {
      void getCustomerReport(normalized)
        .then((report) => {
          if (!cancelled) setLoaded({ phone: normalized, report });
        })
        .catch(() => {
          if (!cancelled) setLoaded({ phone: normalized, report: null });
        });
    }, LOOKUP_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [normalized]);

  if (!normalized) return null;
  if (!loaded || loaded.phone !== normalized) {
    return (
      <p className="mt-2 text-[11px] font-medium text-slate-400" aria-live="polite">
        {tx("Looking up past orders…")}
      </p>
    );
  }
  if (!loaded.report) {
    return (
      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
        <OrderRiskBadge phone={normalized} mode="admin" compact />
      </div>
    );
  }

  const summary = customerRiskSummary(loaded.report);
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <OrderRiskBadge phone={normalized} mode="admin" compact />
      <p className="text-xs font-medium text-slate-700">
        {summary.ordersLabel}
        <span className="text-slate-400"> · </span>
        {tx("Success")} {summary.successLabel}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {summary.risk ? (
          <RiskBadge level={loaded.report.courierCheck.riskLevel} />
        ) : (
          <span className="text-[11px] font-medium text-slate-500">
            {tx("No cached courier check")}
          </span>
        )}
        <Link
          href={customerReportHref(normalized)}
          className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
        >
          {tx("Full report")}
        </Link>
      </div>
    </div>
  );
}
