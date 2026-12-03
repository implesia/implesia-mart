"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";
import {
  buildQuery,
  downloadConsoleXlsx,
  getConsoleSubscriptionsOverview,
  listConsoleSubscriptions,
  type AdminSubscriptionRow,
  type AdminSubscriptionsOverview,
} from "@/lib/mart-api/admin-dropshipper-console";

function taka(n: number | null | undefined): string {
  if (n == null) return "—";
  return `৳${Number(n).toLocaleString("en-US")}`;
}

function fmtDhaka(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(d);
}

function statusPill(status: string): string {
  switch (status) {
    case "active":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "grace":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "hold":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function SubscriptionsConsoleInner() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const searchParams = useSearchParams();

  const [overview, setOverview] = useState<AdminSubscriptionsOverview | null>(null);
  const [rows, setRows] = useState<AdminSubscriptionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const [plan, setPlan] = useState("all");
  const [status, setStatus] = useState(searchParams.get("status") ?? "all");
  const [expiring, setExpiring] = useState(searchParams.get("expiring") ?? "");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState("period_end");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      try {
        const [ov, listRes] = await Promise.all([
          getConsoleSubscriptionsOverview(),
          listConsoleSubscriptions({
            plan: plan === "all" ? undefined : plan,
            status: status === "all" ? undefined : status,
            expiring_in_days: expiring ? Number(expiring) : undefined,
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            q: q.trim() || undefined,
            sort_by: sortBy,
            sort_dir: sortDir,
            page,
            page_size: 25,
          }),
        ]);
        if (!active) return;
        setOverview(ov);
        setRows(listRes.items);
        setTotal(listRes.total);
        setPages(listRes.pages);
        setError("");
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load subscriptions.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, plan, status, expiring, dateFrom, dateTo, q, sortBy, sortDir, page]);

  async function handleExport() {
    setExporting(true);
    try {
      const qs = buildQuery({
        plan: plan === "all" ? undefined : plan,
        status: status === "all" ? undefined : status,
        expiring_in_days: expiring ? Number(expiring) : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        q: q.trim() || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      await downloadConsoleXlsx(
        `/api/v1/admin/dropshipping/console/subscriptions/export.xlsx${qs}`,
        "dropshipper-subscriptions.xlsx",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view subscriptions.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tx("Subscriptions Overview & Directory")}
        description={tx(
          "Track active paid plans, MRR estimate, monthly revenue, upcoming expirations (7/14/30 days), and partner renewals.",
        )}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport()}
              className={adminButtonClass.secondary}
            >
              {exporting ? tx("Exporting...") : tx("Export .xlsx")}
            </button>
            <Link href="/admin/dropshipping/plans" className={adminButtonClass.primary}>
              {tx("Plans & Pricing")}
            </Link>
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* KPI Cards */}
      {overview ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">{tx("Active Paid Plans")}</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{overview.active_paid_total}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              {Object.entries(overview.active_paid_by_plan)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" · ") || "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">{tx("MRR Estimate")}</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">
              {taka(overview.mrr_estimate)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">{tx("New / Renewals (Month)")}</p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {overview.new_this_month} / {overview.renewals_this_month}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">{tx("Grace / Expired")}</p>
            <p className="mt-1 text-2xl font-black text-amber-700">
              {overview.grace_count} / {overview.expired_count}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
            <p className="text-xs font-semibold text-rose-700">{tx("On Order Hold")}</p>
            <p className="mt-1 text-2xl font-black text-rose-900">{overview.on_hold_count}</p>
          </div>
        </div>
      ) : null}

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={tx("Search shop or phone...")}
          className={adminFieldClass}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
        >
          <option value="all">{tx("All Statuses")}</option>
          <option value="active">{tx("Active")}</option>
          <option value="grace">{tx("Grace")}</option>
          <option value="expired">{tx("Expired")}</option>
          <option value="hold">{tx("On Hold")}</option>
        </select>
        <select
          value={expiring}
          onChange={(e) => {
            setExpiring(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
        >
          <option value="">{tx("Any Expiry")}</option>
          <option value="7">{tx("Expiring in 7 days")}</option>
          <option value="14">{tx("Expiring in 14 days")}</option>
          <option value="30">{tx("Expiring in 30 days")}</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
          aria-label={tx("From date")}
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
          aria-label={tx("To date")}
        />
        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [sb, sd] = e.target.value.split(":");
            setSortBy(sb || "period_end");
            setSortDir(sd === "desc" ? "desc" : "asc");
            setPage(1);
          }}
          className={adminFieldClass}
        >
          <option value="period_end:asc">{tx("Ends Soonest First")}</option>
          <option value="period_end:desc">{tx("Ends Latest First")}</option>
          <option value="days_remaining:asc">{tx("Days Left (Low → High)")}</option>
          <option value="shop_name:asc">{tx("Shop Name (A → Z)")}</option>
        </select>
      </div>

      {/* Directory Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("Loading subscriptions...")}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("No matching subscriptions found.")}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-4 py-3 font-semibold">{tx("Partner Shop")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Plan")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Cycle")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Start")}</th>
                <th className="px-3 py-3 font-semibold">{tx("End")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Days Left")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Auto-Renew")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Status")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Last Payment")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.profile_id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/dropshipping/partners/${r.profile_id}?tab=subscription`}
                      className="font-bold text-slate-900 hover:text-[#0b5e56] hover:underline"
                    >
                      {r.shop_name}
                    </Link>
                    <p className="text-[11px] text-slate-500">{r.shop_phone}</p>
                  </td>
                  <td className="px-3 py-3 font-semibold text-slate-800">{r.plan_name}</td>
                  <td className="px-3 py-3 capitalize text-slate-600">{r.billing_cycle}</td>
                  <td className="px-3 py-3 text-slate-600">{fmtDhaka(r.current_period_start)}</td>
                  <td className="px-3 py-3 font-medium text-slate-800">
                    {fmtDhaka(r.current_period_end)}
                  </td>
                  <td className="px-3 py-3 font-bold text-slate-900">
                    {r.days_remaining != null ? `${r.days_remaining}d` : "—"}
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {r.auto_renew ? tx("Yes") : tx("No")}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${statusPill(r.status)}`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {r.last_payment_amount != null ? (
                      <div>
                        <span className="font-semibold text-slate-800">
                          {taka(r.last_payment_amount)}
                        </span>{" "}
                        ({r.last_payment_method})
                        <p className="text-[10px] text-slate-400">
                          {fmtDhaka(r.last_payment_at)}
                        </p>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span>
            {tx("Total:")} {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={adminButtonClass.secondary}
            >
              {tx("Previous")}
            </button>
            <span>
              {page} / {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className={adminButtonClass.secondary}
            >
              {tx("Next")}
            </button>
          </div>
        </div>
      </div>

      {/* Monthly Subscription Revenue */}
      {overview && overview.revenue_by_month.length > 0 ? (
        <section
          id="revenue"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="mb-3 text-base font-bold text-slate-900">
            {tx("Subscription Revenue by Month")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">{tx("Month")}</th>
                  <th className="py-2 pr-4 font-semibold">{tx("Manual Payments")}</th>
                  <th className="py-2 pr-4 font-semibold">{tx("Wallet Payments")}</th>
                  <th className="py-2 font-semibold">{tx("Total Revenue")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.revenue_by_month.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2 pr-4 font-mono font-semibold text-slate-800">{m.month}</td>
                    <td className="py-2 pr-4 text-slate-600">{taka(m.manual_payments)}</td>
                    <td className="py-2 pr-4 text-slate-600">{taka(m.wallet_payments)}</td>
                    <td className="py-2 font-bold text-emerald-700">{taka(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function AdminDropshippingSubscriptionsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <SubscriptionsConsoleInner />
    </Suspense>
  );
}
