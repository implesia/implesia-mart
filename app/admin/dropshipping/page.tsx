"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AdminPageHeader, adminButtonClass } from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";
import {
  downloadConsoleXlsx,
  getConsoleOverview,
  type AdminConsoleOverview,
} from "@/lib/mart-api/admin-dropshipper-console";

function taka(n: number): string {
  return `৳${Number(n || 0).toLocaleString("en-US")}`;
}

export default function AdminDropshippingOverviewPage() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const [data, setData] = useState<AdminConsoleOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      try {
        const res = await getConsoleOverview();
        if (active) {
          setData(res);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load dropshipper overview.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead]);

  async function handleExportPartners() {
    setExporting(true);
    try {
      await downloadConsoleXlsx(
        "/api/v1/admin/dropshipping/console/partners/export.xlsx",
        "dropshipper-partners.xlsx",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export Excel.");
    } finally {
      setExporting(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view dropshipper operations.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tx("Dropshipper Overview")}
        description={tx(
          "Live KPIs across partners, pending approval queues, awaiting-partner orders, RTO, wallet liabilities, and expiring subscriptions.",
        )}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportPartners()}
              className={adminButtonClass.secondary}
            >
              {exporting ? tx("Exporting...") : tx("Export Partners .xlsx")}
            </button>
            <Link href="/admin/dropshipping/subscriptions" className={adminButtonClass.primary}>
              {tx("Subscriptions")}
            </Link>
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {tx("Loading dropshipper KPIs...")}
        </div>
      ) : null}

      {data ? (
        <>
          {/* Row 1: Urgent Queues & Alerts */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/admin/dropshipping/partners?status=pending"
              className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 transition hover:border-amber-300"
            >
              <p className="text-xs font-semibold text-amber-800">
                {tx("Pending Partner Applications")}
              </p>
              <p className="mt-1 text-2xl font-black text-amber-950">{data.pending_count}</p>
              <p className="mt-1 text-[11px] text-amber-700">{tx("Review KYC & approve")}</p>
            </Link>

            <Link
              href="/admin/orders/list?channel=dropship&partner_status=pending_partner"
              className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 transition hover:border-sky-300"
            >
              <p className="text-xs font-semibold text-sky-800">{tx("Orders Awaiting Partner")}</p>
              <p className="mt-1 text-2xl font-black text-sky-950">
                {data.orders_awaiting_partner}
              </p>
              <p className="mt-1 text-[11px] text-sky-700">{tx("Not yet sent to Implesia")}</p>
            </Link>

            <Link
              href="/admin/dropshipping/subscriptions?expiring=7"
              className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 transition hover:border-indigo-300"
            >
              <p className="text-xs font-semibold text-indigo-800">
                {tx("Subscriptions Expiring (7d)")}
              </p>
              <p className="mt-1 text-2xl font-black text-indigo-950">
                {data.subscriptions_expiring_7d}
              </p>
              <p className="mt-1 text-[11px] text-indigo-700">{tx("View expiring directory")}</p>
            </Link>

            <Link
              href="/admin/dropshipping/subscriptions?status=hold"
              className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 transition hover:border-rose-300"
            >
              <p className="text-xs font-semibold text-rose-800">{tx("Partners on Hold")}</p>
              <p className="mt-1 text-2xl font-black text-rose-950">{data.partners_on_hold}</p>
              <p className="mt-1 text-[11px] text-rose-700">
                {tx("Suspended:")} {data.suspended_count}
              </p>
            </Link>
          </div>

          {/* Row 2: Partners, Today's Orders, RTO, Pending Queues */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Partners by Status")}</p>
              <p className="mt-1 text-2xl font-black text-slate-900">{data.total_partners}</p>
              <p className="mt-1 text-xs text-slate-600">
                {tx("Approved")} {data.approved_count} · {tx("Pending")} {data.pending_count} ·{" "}
                {tx("Rejected")} {data.rejected_count}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">
                {tx("Today's Dropship Orders (Dhaka)")}
              </p>
              <p className="mt-1 text-2xl font-black text-slate-900">
                {data.today_dropship_orders}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {tx("Revenue:")} {taka(data.today_dropship_revenue)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Returns & RTO")}</p>
              <p className="mt-1 text-2xl font-black text-slate-900">
                {data.rto_rate.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.rto_orders_count} / {data.total_dropship_orders} {tx("orders")}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Pending Finance Queues")}</p>
              <div className="mt-1.5 space-y-1 text-xs">
                <Link
                  href="/admin/dropshipping/payouts"
                  className="flex justify-between text-slate-700 hover:underline"
                >
                  <span>{tx("Payout Requests")}</span>
                  <strong className="text-slate-900">{data.pending_payouts_count}</strong>
                </Link>
                <Link
                  href="/admin/dropshipping/topups"
                  className="flex justify-between text-slate-700 hover:underline"
                >
                  <span>{tx("Wallet Top-Ups")}</span>
                  <strong className="text-slate-900">{data.pending_topups_count}</strong>
                </Link>
                <Link
                  href="/admin/dropshipping/plans?tab=payments"
                  className="flex justify-between text-slate-700 hover:underline"
                >
                  <span>{tx("Plan Payments")}</span>
                  <strong className="text-slate-900">{data.pending_plan_payments_count}</strong>
                </Link>
              </div>
            </div>
          </div>

          {/* Row 3: Wallet Liabilities */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">
                {tx("Pending Wallet Liability")}
              </p>
              <p className="mt-1 text-xl font-black text-slate-900">
                {taka(data.total_pending_balance)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">
                {tx("Available Wallet Liability")}
              </p>
              <p className="mt-1 text-xl font-black text-emerald-700">
                {taka(data.total_available_balance)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">
                {tx("Locked for Withdrawal")}
              </p>
              <p className="mt-1 text-xl font-black text-amber-700">
                {taka(data.total_locked_balance)}
              </p>
            </div>
          </div>

          {/* Quick Navigation */}
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/dropshipping/partners" className={adminButtonClass.secondary}>
              {tx("All Partners")}
            </Link>
            <Link
              href="/admin/dropshipping/reports/performance"
              className={adminButtonClass.secondary}
            >
              {tx("Partner Performance")}
            </Link>
            <Link
              href="/admin/dropshipping/reports/inventory-demand"
              className={adminButtonClass.secondary}
            >
              {tx("Inventory & Demand")}
            </Link>
            <Link
              href="/admin/dropshipping/wallet-adjustments"
              className={adminButtonClass.secondary}
            >
              {tx("Wallet Adjustments")}
            </Link>
            <Link href="/admin/dropshipping/activity" className={adminButtonClass.secondary}>
              {tx("Activity Log")}
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
