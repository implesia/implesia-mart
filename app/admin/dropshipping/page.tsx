"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Clock,
  CreditCard,
  Filter,
  Package,
  Search,
  ShoppingBag,
  Store,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";

import { AdminPageHeader, adminButtonClass } from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  EMPTY_DROPSHIPPING_OVERVIEW_FILTERS,
  applyOverviewDatePreset,
  buildDropshipOrdersDrilldownUrl,
  buildPartnersUrl,
  buildSubscriptionsUrl,
  hasActiveDropshippingOverviewFilters,
  type DropshippingOverviewFilters,
  type PartnerStatusFilter,
} from "@/lib/admin/dropshipping-query";
import { type DatePreset } from "@/lib/admin/order-item-link";
import { dateSpanError } from "@/lib/admin/orders-desk";
import { useI18n } from "@/lib/i18n/provider";
import {
  downloadConsoleXlsx,
  getConsoleOverview,
  listConsoleSubscriptions,
  type AdminConsoleOverview,
  type AdminSubscriptionRow,
} from "@/lib/mart-api/admin-dropshipper-console";
import {
  listAdminDropshippingPartners,
  type AdminDropshipperPartner,
} from "@/lib/mart-api/admin-dropshipping";
import type { MartOrder } from "@/lib/mart-api/orders";
import { listDeskOrders } from "@/lib/mart-api/orders-desk";
import { cn } from "@/lib/utils";

function taka(n: number): string {
  return `৳${Number(n || 0).toLocaleString("en-US")}`;
}

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
];

type FilteredSnapshot = {
  partnersTotal: number;
  partners: AdminDropshipperPartner[];
  subscriptionsTotal: number;
  subscriptions: AdminSubscriptionRow[];
  ordersTotal: number;
  ordersRevenue: number;
  orders: MartOrder[];
};

export default function AdminDropshippingOverviewPage() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const [data, setData] = useState<AdminConsoleOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  // Interactive filters
  const [filters, setFilters] = useState<DropshippingOverviewFilters>(
    EMPTY_DROPSHIPPING_OVERVIEW_FILTERS,
  );
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);
  const [snapshot, setSnapshot] = useState<FilteredSnapshot | null>(null);
  const [filtering, setFiltering] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQuery(filters.q.trim());
    }, 250);
    return () => window.clearTimeout(handle);
  }, [filters.q]);

  const effectiveFilters = useMemo<DropshippingOverviewFilters>(
    () => ({ ...filters, q: debouncedQuery }),
    [filters, debouncedQuery],
  );
  const isFiltered = useMemo(
    () => hasActiveDropshippingOverviewFilters(effectiveFilters),
    [effectiveFilters],
  );
  const rangeError = dateSpanError(filters.dateFrom, filters.dateTo);

  const activeFilterCount = useMemo(
    () =>
      [
        filters.dateFrom || filters.dateTo,
        filters.partnerStatus !== "all" ? filters.partnerStatus : "",
        filters.plan !== "all" ? filters.plan : "",
        filters.q.trim(),
      ].filter(Boolean).length,
    [filters],
  );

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

  useEffect(() => {
    if (!canRead || !isFiltered || rangeError) return;
    let active = true;
    async function loadFiltered() {
      setFiltering(true);
      try {
        const [partnersRes, subsRes, ordersRes] = await Promise.all([
          listAdminDropshippingPartners({
            status:
              effectiveFilters.partnerStatus === "all" ? null : effectiveFilters.partnerStatus,
            q: effectiveFilters.q || undefined,
            page: 1,
            pageSize: 6,
          }),
          listConsoleSubscriptions({
            plan: effectiveFilters.plan === "all" ? undefined : effectiveFilters.plan,
            date_from: effectiveFilters.dateFrom || undefined,
            date_to: effectiveFilters.dateTo || undefined,
            q: effectiveFilters.q || undefined,
            page: 1,
            page_size: 6,
          }),
          listDeskOrders({
            channel: "dropship",
            dateFrom: effectiveFilters.dateFrom || undefined,
            dateTo: effectiveFilters.dateTo || undefined,
            q: effectiveFilters.q || undefined,
            page: 1,
            pageSize: 8,
            sort: "newest",
          }),
        ]);
        if (!active) return;
        const ordersRevenue = ordersRes.items.reduce(
          (sum, ord) =>
            ord.status === "cancelled" || ord.status === "returned" ? sum : sum + ord.total,
          0,
        );
        setSnapshot({
          partnersTotal: partnersRes.total,
          partners: partnersRes.items,
          subscriptionsTotal: subsRes.total,
          subscriptions: subsRes.items,
          ordersTotal: ordersRes.total,
          ordersRevenue,
          orders: ordersRes.items,
        });
      } catch {
        // Keep main overview visible even if a secondary filtered query fails
      } finally {
        if (active) setFiltering(false);
      }
    }
    void loadFiltered();
    return () => {
      active = false;
    };
  }, [canRead, isFiltered, rangeError, effectiveFilters]);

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

  function resetFilters() {
    setFilters(EMPTY_DROPSHIPPING_OVERVIEW_FILTERS);
    setSnapshot(null);
  }

  const partnersDrilldownHref = buildPartnersUrl({
    status: effectiveFilters.partnerStatus,
    q: effectiveFilters.q,
  });
  const subsDrilldownHref = buildSubscriptionsUrl({
    plan: effectiveFilters.plan,
    q: effectiveFilters.q,
  });
  const ordersDrilldownHref = buildDropshipOrdersDrilldownUrl({
    dateFrom: effectiveFilters.dateFrom,
    dateTo: effectiveFilters.dateTo,
    q: effectiveFilters.q,
  });

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view dropshipper operations.")}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5 pb-10">
      <AdminPageHeader
        title={tx("Dropshipper Overview")}
        description={tx(
          "Live KPIs across partners, pending approval queues, awaiting-partner orders, RTO, wallet liabilities, and expiring subscriptions.",
        )}
        action={
          <div className="flex flex-wrap items-center gap-2">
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
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {/* Interactive Filtering Bar */}
      <section
        aria-label={tx("Filter dropshipping overview")}
        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4"
      >
        <div className="flex flex-col gap-3">
          {/* Top row: Search + Date Presets + Mobile Filter Toggle */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={filters.q}
                  onChange={(e) => setFilters((cur) => ({ ...cur, q: e.target.value }))}
                  placeholder={tx("Search partner shop, owner, phone, or order #...")}
                  aria-label={tx("Search dropshipping overview")}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 sm:text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpenMobile((open) => !open)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition sm:hidden",
                  filtersOpenMobile || activeFilterCount > 0
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-700",
                )}
              >
                <Filter className="h-3.5 w-3.5" />
                {tx("Filters")}
                {activeFilterCount > 0 ? (
                  <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <Calendar className="mr-0.5 hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block" />
              {DATE_PRESETS.map((preset) => {
                const active = filters.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setFilters((cur) => applyOverviewDatePreset(cur, preset.id))
                    }
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center rounded-lg border px-2.5 text-xs font-semibold transition",
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    {tx(preset.label)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selects + Custom Date Range */}
          <div
            className={cn(
              "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4",
              !filtersOpenMobile && "hidden sm:grid",
            )}
          >
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Partner Status")}
              <div className="relative mt-1">
                <select
                  value={filters.partnerStatus}
                  onChange={(e) =>
                    setFilters((cur) => ({
                      ...cur,
                      partnerStatus: e.target.value as PartnerStatusFilter,
                    }))
                  }
                  className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="all">{tx("All statuses")}</option>
                  <option value="pending">{tx("Pending KYC")}</option>
                  <option value="approved">{tx("Approved")}</option>
                  <option value="suspended">{tx("Suspended")}</option>
                  <option value="rejected">{tx("Rejected")}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </label>

            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Plan")}
              <div className="relative mt-1">
                <select
                  value={filters.plan}
                  onChange={(e) => setFilters((cur) => ({ ...cur, plan: e.target.value }))}
                  className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="all">{tx("All plans")}</option>
                  <option value="starter">{tx("Starter")}</option>
                  <option value="growth">{tx("Growth")}</option>
                  <option value="business">{tx("Business")}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </label>

            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("From Date")}
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) =>
                  setFilters((cur) => ({
                    ...cur,
                    preset: e.target.value || cur.dateTo ? "custom" : "all",
                    dateFrom: e.target.value,
                  }))
                }
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </label>

            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("To Date")}
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) =>
                  setFilters((cur) => ({
                    ...cur,
                    preset: cur.dateFrom || e.target.value ? "custom" : "all",
                    dateTo: e.target.value,
                  }))
                }
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
          </div>

          {rangeError ? (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {rangeError}
            </p>
          ) : null}

          {activeFilterCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-600">
                <span className="font-semibold text-slate-900">
                  {filtering ? tx("Updating filtered view…") : tx("Filtered Drill-Down Ready")}
                </span>
                {!filtering && snapshot ? (
                  <>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold tabular-nums text-slate-800">
                      {snapshot.partnersTotal} {tx("partners")}
                    </span>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold tabular-nums text-indigo-700">
                      {snapshot.subscriptionsTotal} {tx("subscriptions")}
                    </span>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold tabular-nums text-emerald-700">
                      {snapshot.ordersTotal} {tx("orders")} ({taka(snapshot.ordersRevenue)})
                    </span>
                  </>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                  {tx("Reset")}
                </button>
                <Link
                  href={partnersDrilldownHref}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  {tx("Partners")}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={subsDrilldownHref}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                >
                  {tx("Subscriptions")}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={ordersDrilldownHref}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                >
                  {tx("Dropship Orders")}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {loading && !data ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        </div>
      ) : null}

      {data ? (
        <>
          {/* Row 1: Actionable Priority Queues */}
          <section
            aria-label={tx("Priority queues")}
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <QueueCard
              href="/admin/dropshipping/partners?status=pending"
              label={tx("Pending Applications / KYC")}
              value={String(data.pending_count)}
              hint={tx("Review NID & approve")}
              icon={UserCheck}
              tone="amber"
            />
            <QueueCard
              href="/admin/dropshipping/payouts"
              label={tx("Pending Payouts")}
              value={String(data.pending_payouts_count)}
              hint={`${tx("Top-Ups:")} ${data.pending_topups_count}`}
              icon={Wallet}
              tone="emerald"
            />
            <QueueCard
              href="/admin/dropshipping/plans?tab=payments"
              label={tx("Pending Plan Payments")}
              value={String(data.pending_plan_payments_count)}
              hint={tx("Verify manual upgrades")}
              icon={CreditCard}
              tone="violet"
            />
            <QueueCard
              href="/admin/dropshipping/subscriptions?expiring=7"
              label={tx("Expiring Subscriptions (≤7d)")}
              value={String(data.subscriptions_expiring_7d)}
              hint={tx("Follow up on renewals")}
              icon={Clock}
              tone="indigo"
            />
          </section>

          {/* Row 2: Operational KPIs */}
          <section
            aria-label={tx("Dropshipping operational metrics")}
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <MetricCard
              href="/admin/dropshipping/partners?status=approved"
              label={tx("Active Stores / Partners")}
              value={String(data.approved_count)}
              sub={`${tx("Total:")} ${data.total_partners} · ${tx("Catalog:")} ${data.catalog_products_count}`}
              icon={Store}
            />
            <MetricCard
              href={ordersDrilldownHref}
              label={tx("Dropship Orders & Revenue")}
              value={String(data.today_dropship_orders)}
              sub={`${tx("Today:")} ${taka(data.today_dropship_revenue)} · ${tx("All:")} ${data.total_dropship_orders}`}
              icon={ShoppingBag}
            />
            <MetricCard
              href="/admin/orders/list?channel=dropship&partner_status=pending_partner"
              label={tx("Awaiting Partner & RTO")}
              value={String(data.orders_awaiting_partner)}
              sub={`${tx("RTO:")} ${data.rto_rate.toFixed(1)}% (${data.rto_orders_count}/${data.total_dropship_orders})`}
              icon={Package}
            />
            <MetricCard
              href="/admin/dropshipping/partners?status=suspended"
              label={tx("Suspended / On Hold")}
              value={String(data.suspended_count + data.partners_on_hold)}
              sub={`${tx("Suspended:")} ${data.suspended_count} · ${tx("Order Hold:")} ${data.partners_on_hold}`}
              icon={AlertTriangle}
              danger={data.suspended_count + data.partners_on_hold > 0}
            />
          </section>

          {/* Row 3: Wallet Liabilities */}
          <section
            aria-label={tx("Wallet liabilities")}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <Link
              href="/admin/dropshipping/payouts"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-200"
            >
              <p className="text-xs font-semibold text-slate-500">
                {tx("Pending Wallet Liability")}
              </p>
              <p className="mt-1 text-xl font-black tabular-nums text-slate-900">
                {taka(data.total_pending_balance)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {tx("Unlocking after delivery window")}
              </p>
            </Link>
            <Link
              href="/admin/dropshipping/payouts"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-200"
            >
              <p className="text-xs font-semibold text-slate-500">
                {tx("Available Wallet Liability")}
              </p>
              <p className="mt-1 text-xl font-black tabular-nums text-emerald-700">
                {taka(data.total_available_balance)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {tx("Withdrawable by partners")}
              </p>
            </Link>
            <Link
              href="/admin/dropshipping/payouts"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-amber-200"
            >
              <p className="text-xs font-semibold text-slate-500">
                {tx("Locked for Withdrawal")}
              </p>
              <p className="mt-1 text-xl font-black tabular-nums text-amber-700">
                {taka(data.total_locked_balance)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {tx("Pending payout processing")}
              </p>
            </Link>
          </section>

          {/* Filtered Live Preview Section (shown when any filter is active) */}
          {isFiltered && snapshot ? (
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Filtered Partners */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {tx("Matching Partners")} ({snapshot.partnersTotal})
                  </h2>
                  <Link
                    href={partnersDrilldownHref}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {tx("Open Directory")}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {snapshot.partners.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    {tx("No partners match the current filter.")}
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {snapshot.partners.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/admin/dropshipping/partners/${p.id}`}
                            className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {p.shopName}
                          </Link>
                          <p className="truncate text-[11px] text-slate-500">
                            {p.userFullName} · {p.shopPhone}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                          {p.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Filtered Dropship Orders */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {tx("Matching Dropship Orders")} ({snapshot.ordersTotal})
                  </h2>
                  <Link
                    href={ordersDrilldownHref}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {tx("Open Orders List")}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {snapshot.orders.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    {tx("No dropship orders match the current filter.")}
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {snapshot.orders.map((ord) => (
                      <li
                        key={ord.id}
                        className="flex items-center justify-between gap-2 px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/admin/orders/${ord.id}`}
                            className="font-mono font-bold text-slate-900 hover:text-indigo-600"
                          >
                            {ord.number}
                          </Link>
                          <p className="truncate text-[11px] text-slate-500">
                            {ord.customerName} · {ord.phone}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-semibold tabular-nums text-slate-900">
                            {taka(ord.total)}
                          </p>
                          <p className="text-[10px] uppercase text-slate-500">{ord.status}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : null}

          {/* Quick Navigation */}
          <section className="flex flex-wrap gap-2">
            <Link href="/admin/dropshipping/partners" className={adminButtonClass.secondary}>
              {tx("All Partners")}
            </Link>
            <Link
              href="/admin/dropshipping/partners?status=pending"
              className={adminButtonClass.secondary}
            >
              {tx("Applications & KYC")}
            </Link>
            <Link
              href="/admin/dropshipping/plans?tab=payments"
              className={adminButtonClass.secondary}
            >
              {tx("Plan Payments Queue")}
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
          </section>
        </>
      ) : null}
    </div>
  );
}

function QueueCard({
  href,
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  href: string;
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "amber" | "emerald" | "violet" | "indigo";
}) {
  const styles = {
    amber: "border-amber-200 bg-amber-50/70 hover:border-amber-300 text-amber-950",
    emerald: "border-emerald-200 bg-emerald-50/70 hover:border-emerald-300 text-emerald-950",
    violet: "border-violet-200 bg-violet-50/70 hover:border-violet-300 text-violet-950",
    indigo: "border-indigo-200 bg-indigo-50/70 hover:border-indigo-300 text-indigo-950",
  };
  const iconStyles = {
    amber: "bg-amber-100 text-amber-800",
    emerald: "bg-emerald-100 text-emerald-800",
    violet: "bg-violet-100 text-violet-800",
    indigo: "bg-indigo-100 text-indigo-800",
  };
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col justify-between rounded-xl border p-3.5 transition sm:p-4",
        styles[tone],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{label}</p>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            iconStyles[tone],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2.5">
        <p className="text-2xl font-black tabular-nums">{value}</p>
        <p className="mt-0.5 truncate text-[11px] opacity-80">{hint}</p>
      </div>
    </Link>
  );
}

function MetricCard({
  href,
  label,
  value,
  sub,
  icon: Icon,
  danger = false,
}: {
  href: string;
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col justify-between rounded-xl border bg-white p-3.5 shadow-xs transition sm:p-4",
        danger
          ? "border-rose-200 bg-rose-50/40 hover:border-rose-300"
          : "border-slate-200 hover:border-indigo-200 hover:shadow-sm",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            danger ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600",
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2.5">
        <p
          className={cn(
            "text-2xl font-black tabular-nums",
            danger ? "text-rose-900" : "text-slate-900",
          )}
        >
          {value}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</p>
      </div>
    </Link>
  );
}
