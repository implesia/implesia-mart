"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { AdminPageHeader, adminButtonClass } from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  getAdminDropshippingOverview,
  listAdminDropshippingPartners,
  listAdminDropshippingPayouts,
  listAdminDropshippingTopups,
  type AdminDropshippingOverview,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

export default function AdminDropshippingOverviewPage() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<AdminDropshippingOverview | null>(null);
  const [pendingPayoutsTotal, setPendingPayoutsTotal] = useState(0);
  const [pendingPayoutsCount, setPendingPayoutsCount] = useState(0);
  const [pendingTopupsCount, setPendingTopupsCount] = useState(0);
  const [dropshipOrdersCount, setDropshipOrdersCount] = useState(0);
  const [avgRtoRate, setAvgRtoRate] = useState(0);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [ov, partnersRes, payoutsRes, topupsRes] = await Promise.all([
          getAdminDropshippingOverview(),
          listAdminDropshippingPartners({ page: 1, pageSize: 100 }),
          listAdminDropshippingPayouts({ status: "pending", page: 1, pageSize: 100 }),
          listAdminDropshippingTopups({ status: "pending", page: 1, pageSize: 50 }),
        ]);
        if (!active) return;
        setOverview(ov);
        setPendingPayoutsCount(payoutsRes.total);
        setPendingPayoutsTotal(
          payoutsRes.items.reduce((sum, p) => sum + p.amount, 0),
        );
        setPendingTopupsCount(topupsRes.total);

        const delivered = partnersRes.items.reduce((s, p) => s + p.deliveredCount, 0);
        const returned = partnersRes.items.reduce((s, p) => s + p.returnedCount, 0);
        const totalCompleted = delivered + returned;
        setDropshipOrdersCount(totalCompleted);
        setAvgRtoRate(
          totalCompleted > 0 ? Math.round((returned / totalCompleted) * 1000) / 10 : 0,
        );
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load dropshipping overview.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead]);

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to view Dropshipping &amp; Partners.")}
      </div>
    );
  }

  const kpis = [
    {
      label: "Active Dropshippers",
      value: overview ? String(overview.approvedCount) : "—",
      sub: overview ? `${overview.totalPartners} total partners` : "",
      icon: "storefront",
      tone: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
      href: "/admin/dropshipping/partners?status=approved",
    },
    {
      label: "Pending KYC Applications",
      value: overview ? String(overview.pendingCount) : "—",
      sub: overview && overview.pendingCount > 0 ? "Action needed" : "All reviewed",
      icon: "verified_user",
      tone:
        overview && overview.pendingCount > 0
          ? "bg-amber-50 text-amber-800 border-amber-200/80"
          : "bg-emerald-50 text-emerald-700 border-emerald-200/70",
      href: "/admin/dropshipping/partners?status=pending",
    },
    {
      label: "Completed Dropship Orders",
      value: loading ? "—" : String(dropshipOrdersCount),
      sub: overview ? `${overview.catalogProductsCount} catalog products` : "",
      icon: "local_shipping",
      tone: "bg-sky-50 text-sky-700 border-sky-200/70",
      href: "/admin/orders/list",
    },
    {
      label: "Pending Payouts",
      value: loading ? "—" : formatTaka(pendingPayoutsTotal),
      sub: `${pendingPayoutsCount} request${pendingPayoutsCount === 1 ? "" : "s"} awaiting payment`,
      icon: "payments",
      tone:
        pendingPayoutsCount > 0
          ? "bg-rose-50 text-rose-700 border-rose-200/80"
          : "bg-neutral-50 text-neutral-700 border-neutral-200",
      href: "/admin/dropshipping/payouts",
    },
    {
      label: "Avg RTO Rate",
      value: loading ? "—" : `${avgRtoRate.toFixed(1)}%`,
      sub: dropshipOrdersCount > 0 ? "Across all partners" : "No completed orders yet",
      icon: "assignment_return",
      tone:
        avgRtoRate >= 20
          ? "bg-rose-50 text-rose-700 border-rose-200/80"
          : "bg-emerald-50 text-emerald-700 border-emerald-200/70",
      href: "/admin/dropshipping/partners",
    },
  ];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={tx("Dropshipping Hub")}
        description={tx("Monitor partner onboarding, white-label orders, wallet liabilities, payouts, and RTO health.")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {overview ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                  overview.enabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700",
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    overview.enabled ? "bg-emerald-500" : "bg-rose-500",
                  )}
                />
                {overview.enabled ? tx("Program Active") : tx("Program Paused")}
              </span>
            ) : null}
            <Link
              href="/admin/dropshipping/settings"
              className={adminButtonClass.secondary}
            >
              <MaterialIcon name="tune" className="text-[16px]" />
              {tx("Settings")}
            </Link>
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* 5 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="group flex flex-col justify-between rounded-xl border border-neutral-200/90 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-neutral-500">{tx(kpi.label)}</p>
              <span
                className={cn(
                  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                  kpi.tone,
                )}
              >
                <MaterialIcon name={kpi.icon} className="text-[18px]" />
              </span>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-bold tracking-tight text-neutral-900 tabular-nums">
                {kpi.value}
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">{kpi.sub}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Wallet Liability Breakdown & Quick Action Queues */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                {tx("Partner Wallet Liabilities")}
              </h2>
              <p className="text-xs text-neutral-500">
                {tx("Real-time double-entry ledger balances across all dropshippers")}
              </p>
            </div>
            <MaterialIcon
              name="account_balance"
              className="text-[20px] text-neutral-400"
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-neutral-100 bg-neutral-50/80 p-3">
              <p className="text-[11px] font-medium text-neutral-500">
                {tx("Pending (T+3 Lock)")}
              </p>
              <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
                {overview ? formatTaka(overview.totalPendingBalance) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-neutral-100 bg-neutral-50/80 p-3">
              <p className="text-[11px] font-medium text-neutral-500">
                {tx("Available Balance")}
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                {overview ? formatTaka(overview.totalAvailableBalance) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-neutral-100 bg-neutral-50/80 p-3">
              <p className="text-[11px] font-medium text-neutral-500">
                {tx("Locked Withdrawals")}
              </p>
              <p className="mt-1 text-lg font-bold text-indigo-700 tabular-nums">
                {overview ? formatTaka(overview.totalLockedBalance) : "—"}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-neutral-900">{tx("Quick Action Queues")}</h2>
          <p className="text-xs text-neutral-500">
            {tx("Jump directly to pending approvals and financial verifications")}
          </p>
          <div className="mt-3 divide-y divide-neutral-100">
            <Link
              href="/admin/dropshipping/partners?status=pending"
              className="flex items-center justify-between py-2.5 text-sm transition hover:text-indigo-600"
            >
              <span className="flex items-center gap-2 font-medium text-neutral-800">
                <MaterialIcon name="verified_user" className="text-[18px] text-amber-600" />
                {tx("Review Pending KYC Applications")}
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 tabular-nums">
                {overview?.pendingCount ?? 0}
              </span>
            </Link>
            <Link
              href="/admin/dropshipping/payouts"
              className="flex items-center justify-between py-2.5 text-sm transition hover:text-indigo-600"
            >
              <span className="flex items-center gap-2 font-medium text-neutral-800">
                <MaterialIcon name="payments" className="text-[18px] text-indigo-600" />
                {tx("Process Pending Payout Requests")}
              </span>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 tabular-nums">
                {pendingPayoutsCount}
              </span>
            </Link>
            <Link
              href="/admin/dropshipping/topups"
              className="flex items-center justify-between py-2.5 text-sm transition hover:text-indigo-600"
            >
              <span className="flex items-center gap-2 font-medium text-neutral-800">
                <MaterialIcon
                  name="account_balance_wallet"
                  className="text-[18px] text-emerald-600"
                />
                {tx("Verify Wallet Top-Up Requests")}
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
                {pendingTopupsCount}
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
