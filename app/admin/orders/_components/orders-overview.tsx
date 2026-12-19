"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Clock,
  Filter,
  Globe,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
  X,
  XCircle,
} from "lucide-react";

import {
  EMPTY_OVERVIEW_FILTERS,
  buildOrdersListFilterHref,
  datePresetRange,
  hasActiveOverviewFilters,
  resolveOrderItemProductHref,
  type DatePreset,
  type OverviewFilterState,
} from "@/lib/admin/order-item-link";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABEL,
  dateSpanError,
  formatRatePercent,
  isOrderChannel,
  isOrderOrigin,
  isOrderStatus,
  isPaymentStatus,
  sumStatusCounts,
} from "@/lib/admin/orders-desk";
import { useI18n } from "@/lib/i18n/provider";
import type { MartOrder, OrderDirectory } from "@/lib/mart-api/orders";
import {
  getOrderOverview,
  listDeskOrders,
  type OrderOverview,
} from "@/lib/mart-api/orders-desk";
import { MartApiError } from "@/lib/mart-api/products";
import { ORDER_STATUSES, formatTaka } from "@/lib/mart-mock/store";
import {
  ADMIN_ORDER_REALTIME_EVENTS,
  isAdminOrderSyncEvent,
} from "@/lib/realtime/order-sync";
import { useDebouncedRealtimeRefresh } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";

import {
  ADMIN_ORDER_STATUS_LABEL,
  AdminEmpty,
  AdminPageHeader,
  OrderStatusBadge,
} from "../../_components/admin-ui";
import { OriginBadge, PaymentStatusBadge } from "./order-badges";
import { OrderItemThumbnail, OrderItemTitleLink } from "./order-item-chip";

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
];

export function OrdersOverview() {
  const { tx } = useI18n();
  const [data, setData] = useState<OrderOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Interactive filter state
  const [filters, setFilters] = useState<OverviewFilterState>(EMPTY_OVERVIEW_FILTERS);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);
  const [filteredDirectory, setFilteredDirectory] = useState<OrderDirectory | null>(null);
  const [filtering, setFiltering] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQuery(filters.q.trim());
    }, 250);
    return () => window.clearTimeout(handle);
  }, [filters.q]);

  const effectiveFilters = useMemo<OverviewFilterState>(
    () => ({ ...filters, q: debouncedQuery }),
    [filters, debouncedQuery],
  );
  const isFiltered = useMemo(
    () => hasActiveOverviewFilters(effectiveFilters),
    [effectiveFilters],
  );
  const rangeError = dateSpanError(filters.dateFrom, filters.dateTo);
  const drilldownHref = useMemo(
    () => buildOrdersListFilterHref(effectiveFilters),
    [effectiveFilters],
  );

  const activeFilterCount = useMemo(() => {
    return [
      filters.dateFrom || filters.dateTo,
      filters.status,
      filters.paymentStatus,
      filters.origin,
      filters.channel,
      filters.q.trim(),
    ].filter(Boolean).length;
  }, [filters]);

  useEffect(() => {
    let cancelled = false;
    const silent = refreshTick > 0;
    void getOrderOverview()
      .then((next) => {
        if (!cancelled) {
          setData(next as OrderOverview);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled && !silent) {
          setError(
            reason instanceof MartApiError
              ? reason.message
              : "Could not load the orders overview.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  useEffect(() => {
    if (!isFiltered || rangeError) {
      return;
    }
    let cancelled = false;
    async function runFilter() {
      setFiltering(true);
      setFilterError(null);
      try {
        const next = await listDeskOrders({
          q: effectiveFilters.q || undefined,
          status: isOrderStatus(effectiveFilters.status) ? effectiveFilters.status : null,
          paymentStatus: isPaymentStatus(effectiveFilters.paymentStatus)
            ? effectiveFilters.paymentStatus
            : null,
          origin: isOrderOrigin(effectiveFilters.origin) ? effectiveFilters.origin : null,
          channel: isOrderChannel(effectiveFilters.channel) ? effectiveFilters.channel : null,
          dateFrom: effectiveFilters.dateFrom || undefined,
          dateTo: effectiveFilters.dateTo || undefined,
          sort: "newest",
          page: 1,
          pageSize: 15,
        });
        if (!cancelled) {
          setFilteredDirectory(next);
          setFilterError(null);
        }
      } catch (reason: unknown) {
        if (!cancelled) {
          setFilterError(
            reason instanceof MartApiError ? reason.message : "Could not load filtered orders.",
          );
        }
      } finally {
        if (!cancelled) {
          setFiltering(false);
        }
      }
    }
    void runFilter();
    return () => {
      cancelled = true;
    };
  }, [isFiltered, rangeError, effectiveFilters, refreshTick]);

  useDebouncedRealtimeRefresh(
    "admin",
    ADMIN_ORDER_REALTIME_EVENTS,
    () => {
      setRefreshTick((n) => n + 1);
    },
    {
      delayMs: 300,
      filter: isAdminOrderSyncEvent,
    },
  );

  function applyDatePreset(preset: DatePreset) {
    if (preset === "all") {
      setFilters((cur) => ({ ...cur, preset: "all", dateFrom: "", dateTo: "" }));
      return;
    }
    if (preset === "custom") {
      setFilters((cur) => ({ ...cur, preset: "custom" }));
      return;
    }
    const { dateFrom, dateTo } = datePresetRange(preset);
    setFilters((cur) => ({ ...cur, preset, dateFrom, dateTo }));
  }

  function clearFilters() {
    setFilters(EMPTY_OVERVIEW_FILTERS);
    setFilteredDirectory(null);
    setFilterError(null);
  }

  const filteredRows: MartOrder[] = isFiltered ? (filteredDirectory?.items ?? []) : [];
  const filteredTotal = isFiltered ? (filteredDirectory?.total ?? 0) : 0;
  const filteredRevenue = useMemo(
    () =>
      filteredRows.reduce(
        (sum, order) =>
          order.status === "cancelled" || order.status === "returned" ? sum : sum + order.total,
        0,
      ),
    [filteredRows],
  );

  return (
    <div className="min-w-0 space-y-4 pb-10">
      <AdminPageHeader
        title={tx("Orders Overview")}
        description={tx(
          "Today, this week, and this month use Asia/Dhaka. Revenue leaves out cancelled and returned orders. Counts include every status.",
        )}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={drilldownHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 sm:text-sm"
            >
              {tx("Full Orders List")}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/admin/orders/new"
              className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:px-4 sm:text-sm"
            >
              {tx("Create Order")}
            </Link>
          </div>
        }
      />

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </p>
      ) : null}

      {!data && !error ? (
        <div
          className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
          aria-busy="true"
        >
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        </div>
      ) : null}

      {data ? (
        <>
          {/* KPI Grid */}
          <section
            aria-label={tx("Order metrics")}
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5"
          >
            <Kpi
              label={tx("Today's Orders")}
              value={String(data.today.orders)}
              hint={formatTaka(data.today.revenue)}
              icon={Clock}
              tone="indigo"
            />
            <Kpi
              label={tx("This Week")}
              value={String(data.week.orders)}
              hint={formatTaka(data.week.revenue)}
              icon={ShoppingBag}
              tone="violet"
            />
            <Kpi
              label={tx("This Month")}
              value={String(data.month.orders)}
              hint={formatTaka(data.month.revenue)}
              icon={TrendingUp}
              tone="emerald"
            />

            <Kpi
              label={tx("Pending Confirm")}
              value={String(data.pendingConfirm)}
              hint={tx("Needs review")}
              href="/admin/orders/list?status=new"
              icon={Clock}
              tone="amber"
            />
            <Kpi
              label={tx("Ready to Pack")}
              value={String(data.readyToPack)}
              hint={tx("Awaiting packing")}
              href="/admin/orders/ready-to-pack"
              icon={Package}
              tone="sky"
            />
            <Kpi
              label={tx("Shipped")}
              value={String(data.shipped)}
              hint={tx("Out for delivery")}
              href="/admin/orders/list?status=shipped"
              icon={Truck}
              tone="blue"
            />

            <Kpi
              label={tx("Return Rate")}
              value={formatRatePercent(data.returnRatePercent)}
              hint={tx("Returned vs Delivered")}
              icon={RotateCcw}
              tone="rose"
            />
            <Kpi
              label={tx("Cancel Rate")}
              value={formatRatePercent(data.cancelRatePercent)}
              hint={tx("Cancelled vs Total")}
              icon={XCircle}
              tone="slate"
            />

            {data.origins.map((origin) => (
              <Kpi
                key={origin.origin}
                label={origin.origin === "online" ? tx("Online Orders") : tx("Offline Orders")}
                value={String(origin.orders)}
                hint={formatTaka(origin.revenue)}
                href={`/admin/orders/list?origin=${origin.origin}`}
                icon={origin.origin === "online" ? Globe : Store}
                tone={origin.origin === "online" ? "indigo" : "amber"}
              />
            ))}
          </section>

          {/* Interactive Overview Filtering Bar */}
          <section
            aria-label={tx("Filter orders")}
            className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-4"
          >
            <div className="flex flex-col gap-3">
              {/* Top row: Search + Quick Date Presets + Mobile Filter Toggle */}
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={filters.q}
                      onChange={(e) => setFilters((cur) => ({ ...cur, q: e.target.value }))}
                      placeholder={tx("Search order #, customer name, or phone...")}
                      aria-label={tx("Search orders")}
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

                {/* Quick Date Presets */}
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  <Calendar className="mr-0.5 hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block" />
                  {DATE_PRESETS.map((preset) => {
                    const active = filters.preset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyDatePreset(preset.id)}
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

              {/* Filter Selects & Custom Date Range */}
              <div
                className={cn(
                  "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6",
                  !filtersOpenMobile && "hidden sm:grid",
                )}
              >
                <OverviewSelect
                  label={tx("Status")}
                  value={filters.status}
                  onChange={(value) => setFilters((cur) => ({ ...cur, status: value }))}
                >
                  <option value="">{tx("All statuses")}</option>
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {tx(ADMIN_ORDER_STATUS_LABEL[status])} ({data.statusCounts[status]})
                    </option>
                  ))}
                </OverviewSelect>

                <OverviewSelect
                  label={tx("Payment")}
                  value={filters.paymentStatus}
                  onChange={(value) => setFilters((cur) => ({ ...cur, paymentStatus: value }))}
                >
                  <option value="">{tx("All payment statuses")}</option>
                  {PAYMENT_STATUSES.map((ps) => (
                    <option key={ps} value={ps}>
                      {tx(PAYMENT_STATUS_LABEL[ps])}
                    </option>
                  ))}
                </OverviewSelect>

                <OverviewSelect
                  label={tx("Source")}
                  value={filters.origin}
                  onChange={(value) => setFilters((cur) => ({ ...cur, origin: value }))}
                >
                  <option value="">{tx("All sources")}</option>
                  <option value="online">{tx("Online")}</option>
                  <option value="offline">{tx("Offline / Counter")}</option>
                </OverviewSelect>

                <OverviewSelect
                  label={tx("Channel")}
                  value={filters.channel}
                  onChange={(value) => setFilters((cur) => ({ ...cur, channel: value }))}
                >
                  <option value="">{tx("All channels")}</option>
                  <option value="implesia">{tx("Direct Implesia")}</option>
                  <option value="dropship">{tx("Dropship Partner")}</option>
                </OverviewSelect>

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
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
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
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
              </div>

              {rangeError ? (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {rangeError}
                </p>
              ) : null}

              {/* Active Filter Summary + Drill-Down Bar */}
              {activeFilterCount > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {filtering
                        ? tx("Filtering orders…")
                        : `${filteredTotal} ${tx("matching orders")}`}
                    </span>
                    {!filtering && filteredRows.length > 0 ? (
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold tabular-nums text-emerald-700 ring-1 ring-inset ring-emerald-200">
                        {tx("Shown revenue:")} {formatTaka(filteredRevenue)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                    >
                      <X className="h-3.5 w-3.5" />
                      {tx("Reset Filters")}
                    </button>
                    <Link
                      href={drilldownHref}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      {tx("Open in Full List")}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* Status Filter Pills */}
          <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-4">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {tx("Quick Filter by Status")}
            </h2>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setFilters((cur) => ({ ...cur, status: "" }))}
                className={cn(
                  "group inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-2xs transition sm:px-3 sm:text-sm",
                  filters.status === ""
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700",
                )}
              >
                {tx("All Orders")}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
                  {sumStatusCounts(data.statusCounts)}
                </span>
              </button>
              {ORDER_STATUSES.map((status) => {
                const active = filters.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() =>
                      setFilters((cur) => ({
                        ...cur,
                        status: cur.status === status ? "" : status,
                      }))
                    }
                    className={cn(
                      "group inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-2xs transition sm:px-3 sm:text-sm",
                      active
                        ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700",
                    )}
                  >
                    {tx(ADMIN_ORDER_STATUS_LABEL[status])}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
                      {data.statusCounts[status]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Filtered or Recent Orders Section */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900">
                  {isFiltered ? tx("Filtered Orders") : tx("Recent Orders")}
                </h2>
                {isFiltered && !filtering ? (
                  <p className="text-[11px] text-slate-500">
                    {tx("Showing")} {filteredRows.length} {tx("of")} {filteredTotal}
                  </p>
                ) : null}
              </div>
              <Link
                href={drilldownHref}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                {isFiltered ? tx("Manage All Matching") : tx("View Full List")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {filterError ? (
              <p role="alert" className="px-4 py-3 text-xs font-medium text-rose-600">
                {filterError}
              </p>
            ) : null}

            {isFiltered ? (
              filtering ? (
                <div className="flex h-40 items-center justify-center" aria-busy="true">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
                </div>
              ) : filteredRows.length === 0 ? (
                <AdminEmpty
                  title={tx("No matching orders")}
                  detail={tx("Try clearing or adjusting your active filters.")}
                />
              ) : (
                <>
                  {/* Mobile cards (<md) */}
                  <div className="divide-y divide-slate-100 md:hidden">
                    {filteredRows.map((order) => {
                      const firstItem = order.items[0];
                      const extra = Math.max(0, order.items.length - 1);
                      const firstHref = firstItem ? resolveOrderItemProductHref(firstItem) : null;
                      return (
                        <div key={order.id} className="space-y-2 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                href={`/admin/orders/${order.id}`}
                                className="font-mono text-xs font-bold text-slate-900 hover:text-indigo-600"
                              >
                                {order.number}
                              </Link>
                              <p className="text-[11px] text-slate-500">
                                {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                              {formatTaka(order.total)}
                            </span>
                          </div>
                          {firstItem ? (
                            <div className="flex items-center gap-2">
                              <OrderItemThumbnail
                                imageSrc={firstItem.imageSrc}
                                title={firstItem.title}
                                href={firstHref}
                                size="xs"
                              />
                              <OrderItemTitleLink
                                item={firstItem}
                                extraCount={extra}
                                className="truncate text-xs"
                              />
                            </div>
                          ) : null}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-slate-700">
                              {order.customerName} · {order.phone}
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                              <OriginBadge origin={order.origin} />
                              <OrderStatusBadge status={order.status} />
                              <PaymentStatusBadge status={order.paymentStatus} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table (md+) */}
                  <div className="hidden w-full overflow-x-auto md:block">
                    <table className="w-full min-w-[46rem] text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50/30 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="w-10 px-4 py-2.5 text-center font-semibold">#</th>
                          <th className="px-4 py-2.5 font-semibold">{tx("Order")}</th>
                          <th className="px-4 py-2.5 font-semibold">{tx("Product")}</th>
                          <th className="px-4 py-2.5 font-semibold">{tx("Customer")}</th>
                          <th className="px-4 py-2.5 font-semibold">{tx("Source")}</th>
                          <th className="px-4 py-2.5 font-semibold">{tx("Status")}</th>
                          <th className="px-4 py-2.5 text-right font-semibold">{tx("Total")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRows.map((order, index) => {
                          const firstItem = order.items[0];
                          const extra = Math.max(0, order.items.length - 1);
                          const firstHref = firstItem
                            ? resolveOrderItemProductHref(firstItem)
                            : null;
                          return (
                            <tr
                              key={order.id}
                              className="group transition-colors hover:bg-slate-50/80"
                            >
                              <td className="px-4 py-3 text-center text-xs font-medium tabular-nums text-slate-400">
                                {index + 1}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <Link
                                  href={`/admin/orders/${order.id}`}
                                  className="font-mono text-xs font-bold text-slate-900 transition-colors group-hover:text-indigo-600"
                                >
                                  {order.number}
                                </Link>
                                <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                                  {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {firstItem ? (
                                  <div className="flex max-w-[220px] items-center gap-2">
                                    <OrderItemThumbnail
                                      imageSrc={firstItem.imageSrc}
                                      title={firstItem.title}
                                      href={firstHref}
                                      size="xs"
                                    />
                                    <OrderItemTitleLink
                                      item={firstItem}
                                      extraCount={extra}
                                      className="truncate text-xs"
                                    />
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span className="block text-xs font-semibold text-slate-800">
                                  {order.customerName}
                                </span>
                                <span className="block font-mono text-[11px] text-slate-500">
                                  {order.phone}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <OriginBadge origin={order.origin} />
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1">
                                  <OrderStatusBadge status={order.status} />
                                  <PaymentStatusBadge status={order.paymentStatus} />
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right text-sm font-semibold tabular-nums text-slate-900">
                                {formatTaka(order.total)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            ) : data.recent.length === 0 ? (
              <AdminEmpty
                title={tx("No orders yet")}
                detail={tx("A checkout or a counter order will show up here.")}
              />
            ) : (
              <>
                {/* Mobile cards (<md) */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {data.recent.map((order) => (
                    <div key={order.id} className="space-y-1.5 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="font-mono text-xs font-bold text-slate-900 hover:text-indigo-600"
                          >
                            {order.number}
                          </Link>
                          <p className="text-[11px] text-slate-500">
                            {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                          {formatTaka(order.total)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-slate-700">
                          {order.customerName} · {order.phone}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <OriginBadge origin={order.origin} />
                          <OrderStatusBadge status={order.status} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop table (md+) */}
                <div className="hidden w-full overflow-x-auto md:block">
                  <table className="w-full min-w-[40rem] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/30 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="w-12 px-4 py-2.5 text-center font-semibold">#</th>
                        <th className="px-4 py-2.5 font-semibold">{tx("Order")}</th>
                        <th className="px-4 py-2.5 font-semibold">{tx("Customer")}</th>
                        <th className="px-4 py-2.5 font-semibold">{tx("Source")}</th>
                        <th className="px-4 py-2.5 font-semibold">{tx("Status")}</th>
                        <th className="px-4 py-2.5 text-right font-semibold">{tx("Total")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recent.map((order, index) => (
                        <tr
                          key={order.id}
                          className="group transition-colors hover:bg-slate-50/80"
                        >
                          <td className="px-4 py-3 text-center text-xs font-medium tabular-nums text-slate-400">
                            {index + 1}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <Link
                              href={`/admin/orders/${order.id}`}
                              className="font-mono text-xs font-bold text-slate-900 transition-colors group-hover:text-indigo-600"
                            >
                              {order.number}
                            </Link>
                            <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                              {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="block text-sm font-medium text-slate-800">
                              {order.customerName}
                            </span>
                            <span className="block font-mono text-[11px] font-medium text-slate-500">
                              {order.phone}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <OriginBadge origin={order.origin} />
                          </td>
                          <td className="px-4 py-3">
                            <OrderStatusBadge status={order.status} />
                          </td>
                          <td className="px-4 py-3 text-right text-sm font-semibold tabular-nums text-slate-900">
                            {formatTaka(order.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function OverviewSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
      {label}
      <div className="relative mt-1">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
      </div>
    </label>
  );
}

// Professional KPI Card Component
function Kpi({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "indigo" | "violet" | "emerald" | "amber" | "sky" | "blue" | "rose" | "slate";
}) {
  const toneStyles = {
    indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    sky: "bg-sky-50 text-sky-600 ring-sky-100",
    blue: "bg-blue-50 text-blue-600 ring-blue-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };

  const content = (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset",
            toneStyles[tone],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2.5 sm:mt-3">
        <p className="text-lg font-semibold tabular-nums text-slate-900 sm:text-xl">{value}</p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">{hint}</p>
      </div>
    </div>
  );

  const baseClass =
    "h-full rounded-xl border border-slate-200 bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-3.5";

  if (!href) return <div className={baseClass}>{content}</div>;

  return (
    <Link
      href={href}
      className={cn(
        baseClass,
        "group block transition-all hover:border-indigo-200 hover:shadow-md",
      )}
    >
      {content}
    </Link>
  );
}