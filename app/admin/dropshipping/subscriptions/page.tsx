"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  buildSubscriptionsUrl,
  parseSubscriptionExpiringParam,
  parseSubscriptionStatusParam,
  subscriptionsHeadingForParams,
  type SubscriptionExpiringFilter,
  type SubscriptionStatusFilter,
} from "@/lib/admin/dropshipping-query";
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
  const router = useRouter();
  const { canRead } = useAdminPermissions("dropshipping");
  const searchParams = useSearchParams();

  // URL-driven filter state (syncs live when sidebar links or browser history change)
  const status = parseSubscriptionStatusParam(searchParams.get("status"));
  const expiring = parseSubscriptionExpiringParam(searchParams.get("expiring"));
  const plan = (searchParams.get("plan") ?? "all").trim() || "all";
  const urlQuery = (searchParams.get("q") ?? "").trim();
  const heading = subscriptionsHeadingForParams(expiring, status);

  const [overview, setOverview] = useState<AdminSubscriptionsOverview | null>(null);
  const [rows, setRows] = useState<AdminSubscriptionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const [searchDraft, setSearchDraft] = useState<{ syncedFrom: string; value: string }>({
    syncedFrom: urlQuery,
    value: urlQuery,
  });
  const q = searchDraft.syncedFrom === urlQuery ? searchDraft.value : urlQuery;

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("period_end");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const filterKey = `${plan}::${status}::${expiring}::${q}::${dateFrom}::${dateTo}::${sortBy}::${sortDir}`;
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  });
  const page = pageState.key === filterKey ? pageState.page : 1;

  function setPage(next: number) {
    setPageState({ key: filterKey, page: next });
  }

  function updateUrlFilters(patch: {
    status?: SubscriptionStatusFilter;
    expiring?: SubscriptionExpiringFilter;
    plan?: string;
    q?: string;
  }) {
    const nextUrl = buildSubscriptionsUrl({
      status: patch.status ?? status,
      expiring: patch.expiring !== undefined ? patch.expiring : expiring,
      plan: patch.plan ?? plan,
      q: patch.q !== undefined ? patch.q : q,
    });
    router.replace(nextUrl, { scroll: false });
  }

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      setLoading(true);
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
    <div className="min-w-0 space-y-5 pb-10">
      <AdminPageHeader
        title={tx(heading.title)}
        description={tx(heading.description)}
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Active Paid Plans")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
              {overview.active_paid_total}
            </p>
            <p className="mt-1 truncate text-[11px] text-slate-500">
              {Object.entries(overview.active_paid_by_plan)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" · ") || "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("MRR Estimate")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-emerald-700">
              {taka(overview.mrr_estimate)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {tx("Matching:")} {total}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("New / Renewals (Month)")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
              {overview.new_this_month} / {overview.renewals_this_month}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Grace / Expired")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-amber-700">
              {overview.grace_count} / {overview.expired_count}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 shadow-xs sm:col-span-1 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
              {tx("On Order Hold")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-rose-900">
              {overview.on_hold_count}
            </p>
          </div>
        </div>
      ) : null}

      {/* Quick View Switcher + Filters */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateUrlFilters({ expiring: "", status: "all" })}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              !expiring && status === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            {tx("All Subscribers")}
          </button>
          <button
            type="button"
            onClick={() => updateUrlFilters({ expiring: "7", status: "all" })}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              expiring === "7"
                ? "bg-indigo-600 text-white"
                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            }`}
          >
            {tx("Expiring ≤7d")}
          </button>
          <button
            type="button"
            onClick={() => updateUrlFilters({ expiring: "", status: "grace" })}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              status === "grace"
                ? "bg-amber-600 text-white"
                : "bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            {tx("In Grace")}
          </button>
          <button
            type="button"
            onClick={() => updateUrlFilters({ expiring: "", status: "hold" })}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              status === "hold"
                ? "bg-rose-600 text-white"
                : "bg-rose-50 text-rose-700 hover:bg-rose-100"
            }`}
          >
            {tx("On Hold")}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setSearchDraft({ syncedFrom: urlQuery, value: e.target.value });
            }}
            onBlur={() => {
              if (q.trim() !== urlQuery) updateUrlFilters({ q: q.trim() });
            }}
            placeholder={tx("Search shop or phone...")}
            className={adminFieldClass}
          />
          <select
            aria-label={tx("Filter by plan")}
            value={plan}
            onChange={(e) => updateUrlFilters({ plan: e.target.value })}
            className={adminFieldClass}
          >
            <option value="all">{tx("All Plans")}</option>
            <option value="starter">{tx("Starter")}</option>
            <option value="growth">{tx("Growth")}</option>
            <option value="business">{tx("Business")}</option>
          </select>
          <select
            aria-label={tx("Filter by status")}
            value={status}
            onChange={(e) =>
              updateUrlFilters({ status: e.target.value as SubscriptionStatusFilter })
            }
            className={adminFieldClass}
          >
            <option value="all">{tx("All Statuses")}</option>
            <option value="active">{tx("Active")}</option>
            <option value="grace">{tx("Grace")}</option>
            <option value="expired">{tx("Expired")}</option>
            <option value="hold">{tx("On Hold")}</option>
          </select>
          <select
            aria-label={tx("Filter by expiry window")}
            value={expiring}
            onChange={(e) =>
              updateUrlFilters({ expiring: e.target.value as SubscriptionExpiringFilter })
            }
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
            onChange={(e) => setDateFrom(e.target.value)}
            className={adminFieldClass}
            aria-label={tx("From date")}
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className={adminFieldClass}
            aria-label={tx("To date")}
          />
          <select
            aria-label={tx("Sort subscriptions")}
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(":");
              setSortBy(sb || "period_end");
              setSortDir(sd === "desc" ? "desc" : "asc");
            }}
            className={adminFieldClass}
          >
            <option value="period_end:asc">{tx("Ends Soonest First")}</option>
            <option value="period_end:desc">{tx("Ends Latest First")}</option>
            <option value="days_remaining:asc">{tx("Days Left (Low → High)")}</option>
            <option value="shop_name:asc">{tx("Shop Name (A → Z)")}</option>
          </select>
        </div>
      </div>

      {/* Directory: Mobile Cards (<md) + Desktop Table (md+) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading && rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("Loading subscriptions...")}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("No matching subscriptions found.")}
          </div>
        ) : (
          <>
            {/* Mobile Cards (<md) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {rows.map((r) => (
                <div key={r.profile_id} className="space-y-2 p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/dropshipping/partners/${r.profile_id}?tab=subscription`}
                        className="block truncate font-bold text-slate-900 hover:text-[#0b5e56]"
                      >
                        {r.shop_name}
                      </Link>
                      <p className="font-mono text-[11px] text-slate-500">{r.shop_phone}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusPill(r.status)}`}
                    >
                      {r.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2">
                    <div>
                      <p className="text-[10px] text-slate-500">{tx("Plan")}</p>
                      <p className="font-semibold text-slate-900">
                        {r.plan_name}{" "}
                        <span className="font-normal capitalize text-slate-500">
                          ({r.billing_cycle})
                        </span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500">{tx("Days Left")}</p>
                      <p className="font-bold tabular-nums text-slate-900">
                        {r.days_remaining != null ? `${r.days_remaining}d` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">{tx("Period")}</p>
                      <p className="text-[11px] text-slate-700">
                        {fmtDhaka(r.current_period_start)} → {fmtDhaka(r.current_period_end)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500">{tx("Auto-Renew")}</p>
                      <p className="font-medium text-slate-700">
                        {r.auto_renew ? tx("Yes") : tx("No")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[11px] text-slate-600">
                      {r.last_payment_amount != null
                        ? `${taka(r.last_payment_amount)} (${r.last_payment_method})`
                        : tx("No payment record")}
                    </span>
                    <Link
                      href={`/admin/dropshipping/partners/${r.profile_id}?tab=subscription`}
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      {tx("Manage →")}
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[58rem] text-left text-xs">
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
                    <th className="px-3 py-3 text-right font-semibold">{tx("Action")}</th>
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
                        <p className="font-mono text-[11px] text-slate-500">{r.shop_phone}</p>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-800">{r.plan_name}</td>
                      <td className="px-3 py-3 capitalize text-slate-600">{r.billing_cycle}</td>
                      <td className="px-3 py-3 text-slate-600">
                        {fmtDhaka(r.current_period_start)}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-800">
                        {fmtDhaka(r.current_period_end)}
                      </td>
                      <td className="px-3 py-3 font-bold tabular-nums text-slate-900">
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
                      <td className="px-3 py-3 text-right">
                        <Link
                          href={`/admin/dropshipping/partners/${r.profile_id}?tab=subscription`}
                          className="font-semibold text-indigo-600 hover:underline"
                        >
                          {tx("Manage")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span>
            {tx("Total:")} {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(Math.max(1, page - 1))}
              className={adminButtonClass.secondary}
            >
              {tx("Previous")}
            </button>
            <span className="tabular-nums">
              {page} / {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage(Math.min(pages, page + 1))}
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
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
        >
          <h2 className="mb-3 text-base font-bold text-slate-900">
            {tx("Subscription Revenue by Month")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-xs">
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
                    <td className="py-2 pr-4 tabular-nums text-slate-600">
                      {taka(m.manual_payments)}
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-slate-600">
                      {taka(m.wallet_payments)}
                    </td>
                    <td className="py-2 font-bold tabular-nums text-emerald-700">
                      {taka(m.total)}
                    </td>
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
