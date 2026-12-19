"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Phone,
  Printer,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

import {
  CALL_STATUSES,
  CALL_STATUS_LABEL,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABEL,
  dateSpanError,
  isCallStatus,
  isOrderChannel,
  isOrderOrigin,
  isOrderStatus,
  isPartnerFulfillmentStatus,
  isPaymentMethod,
  isPaymentStatus,
  nextOrderStatuses,
  type CallStatus,
} from "@/lib/admin/orders-desk";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { bulkOrderStatus, listDeskOrders, patchDeskOrder } from "@/lib/mart-api/orders-desk";
import {
  approveOrderPricingReview,
  type MartOrder,
  type OrderDirectory,
  type OrderWalletSettlement,
} from "@/lib/mart-api/orders";
import { MartApiError } from "@/lib/mart-api/products";
import { ORDER_STATUSES, formatTaka, type OrderStatus } from "@/lib/mart-mock/store";
import {
  ADMIN_ORDER_REALTIME_EVENTS,
  isAdminOrderSyncEvent,
} from "@/lib/realtime/order-sync";
import { useDebouncedRealtimeRefresh } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";
import { formatWeight } from "@/lib/weight";
import { useAdminPermissions } from "@/app/admin/_hooks/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";

import {
  ADMIN_ORDER_STATUS_LABEL,
  AdminEmpty,
  AdminPageHeader,
  PaymentBadge,
  adminFieldClass,
} from "../../_components/admin-ui";
import { useConfirmDelete } from "../../_components/confirm-delete";
import { ImpactDeleteModal, type ImpactDeleteTarget } from "../../_components/impact-delete-modal";
import { useOrderAlerts } from "../../_components/order-alerts/order-alerts-provider";
import { useIsSuperadmin } from "../../_components/use-superadmin";
import { resolveOrderItemProductHref } from "@/lib/admin/order-item-link";
import { OriginBadge, PaymentStatusBadge } from "./order-badges";
import { OrderItemThumbnail, OrderItemTitleLink } from "./order-item-chip";

const SORTS = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "high", label: "Amount, high to low" },
  { id: "low", label: "Amount, low to high" },
] as const;

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200/80",
  new: "bg-blue-50 text-blue-700 border-blue-200/80",
  packed: "bg-teal-50 text-teal-800 border-teal-200/80",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200/80",
  processing: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  shipped: "bg-sky-50 text-sky-700 border-sky-200/80",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200/80",
  returned: "bg-slate-100 text-slate-700 border-slate-300",
};

function walletPillClass(status: OrderWalletSettlement["status"]) {
  if (status === "credited") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "pending") return "bg-amber-50 text-amber-800 ring-amber-200";
  if (status === "clawed_back") return "bg-rose-50 text-rose-700 ring-rose-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function riskPillClass(level: "low" | "medium" | "high" | "unknown") {
  if (level === "low") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (level === "medium") return "bg-amber-50 text-amber-800 ring-amber-200";
  if (level === "high") return "bg-rose-50 text-rose-700 ring-rose-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function OrdersList() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const { canWrite } = useAdminPermissions();
  const canWriteOrders = canWrite("orders");

  const statusParam = params.get("status");
  const originParam = params.get("origin");
  const channelParam = params.get("channel");
  const partnerStatusParam = params.get("partner_status");
  const paymentMethodParam = params.get("payment_method");
  const paymentStatusParam = params.get("payment_status");
  const callStatusParam = params.get("call_status");

  const status = isOrderStatus(statusParam) ? statusParam : null;
  const origin = isOrderOrigin(originParam) ? originParam : null;
  const channel = isOrderChannel(channelParam) ? channelParam : null;
  const partnerStatus = isPartnerFulfillmentStatus(partnerStatusParam) ? partnerStatusParam : null;
  const paymentMethod = isPaymentMethod(paymentMethodParam) ? paymentMethodParam : null;
  const paymentStatus = isPaymentStatus(paymentStatusParam) ? paymentStatusParam : null;
  const callStatus = isCallStatus(callStatusParam) ? callStatusParam : null;
  const sort = SORTS.some((item) => item.id === params.get("sort"))
    ? (params.get("sort") as (typeof SORTS)[number]["id"])
    : "newest";
  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);
  const dateFrom = params.get("date_from") ?? "";
  const dateTo = params.get("date_to") ?? "";
  const courier = params.get("courier") ?? "";
  const shop = params.get("shop") ?? "";
  const rangeError = dateSpanError(dateFrom, dateTo);

  const [query, setQuery] = useState(params.get("q") ?? "");
  const [directory, setDirectory] = useState<OrderDirectory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>("confirmed");
  const [printKind, setPrintKind] = useState("both");
  const [reload, setReload] = useState(0);
  const [silentReload, setSilentReload] = useState(0);
  const lastSilentReloadRef = useRef(0);
  const [deleteTarget, setDeleteTarget] = useState<ImpactDeleteTarget | null>(null);
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [noteOrder, setNoteOrder] = useState<MartOrder | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const canDelete = useIsSuperadmin();
  const confirmAction = useConfirmDelete();
  const { unreadIds } = useOrderAlerts();

  useDebouncedRealtimeRefresh(
    "admin",
    ADMIN_ORDER_REALTIME_EVENTS,
    () => {
      setSilentReload((n) => n + 1);
    },
    {
      delayMs: 350,
      filter: isAdminOrderSyncEvent,
    },
  );

  const activeFilterCount = [
    origin,
    channel,
    partnerStatus,
    paymentMethod,
    paymentStatus,
    callStatus,
    dateFrom,
    dateTo,
    courier,
    shop,
  ].filter(Boolean).length;

  useEffect(() => {
    const wanted = query.trim();
    const current = params.get("q") ?? "";
    if (wanted === current) return;
    const handle = window.setTimeout(() => {
      const search = new URLSearchParams(params.toString());
      if (wanted) search.set("q", wanted);
      else search.delete("q");
      search.delete("page");
      const next = search.toString();
      router.replace(next ? `/admin/orders/list?${next}` : "/admin/orders/list", { scroll: false });
    }, 300);
    return () => window.clearTimeout(handle);
  }, [query, params, router]);

  useEffect(() => {
    if (rangeError) return;
    const isSilentRealtime = silentReload !== lastSilentReloadRef.current;
    lastSilentReloadRef.current = silentReload;
    let cancelled = false;
    void listDeskOrders({
      q: params.get("q") ?? undefined,
      status,
      origin,
      channel,
      shop: shop || undefined,
      partnerStatus,
      paymentMethod,
      paymentStatus,
      callStatus,
      courier: courier || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      scope: params.get("scope") === "transit" ? "transit" : "all",
      sort,
      page,
      pageSize: 20,
    })
      .then((next) => {
        if (!cancelled) {
          setDirectory(next);
          setError(null);
          if (isSilentRealtime) {
            setSelected((prev) => {
              if (prev.length === 0) return prev;
              const visibleIds = new Set(next.items.map((o) => o.id));
              return prev.filter((id) => visibleIds.has(id));
            });
          } else {
            setSelected([]);
          }
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled && !isSilentRealtime) {
          setError(reason instanceof MartApiError ? reason.message : "Could not load orders.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    params,
    status,
    origin,
    channel,
    shop,
    partnerStatus,
    paymentMethod,
    paymentStatus,
    callStatus,
    courier,
    dateFrom,
    dateTo,
    sort,
    page,
    rangeError,
    reload,
    silentReload,
  ]);

  function setParam(key: string, value: string | null) {
    const search = new URLSearchParams(params.toString());
    if (value) search.set(key, value);
    else search.delete(key);
    if (key !== "page") search.delete("page");
    const next = search.toString();
    router.replace(next ? `/admin/orders/list?${next}` : "/admin/orders/list", { scroll: false });
  }

  function clearAllFilters() {
    setQuery("");
    router.replace("/admin/orders/list", { scroll: false });
  }

  function hrefFor(nextStatus?: OrderStatus) {
    const search = new URLSearchParams(params.toString());
    search.delete("page");
    if (nextStatus) search.set("status", nextStatus);
    else search.delete("status");
    const next = search.toString();
    return next ? `/admin/orders/list?${next}` : "/admin/orders/list";
  }

  async function copyValue(key: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function changeStatus(order: MartOrder, next: OrderStatus) {
    if (next === "cancelled" || next === "returned") {
      const label = tx(ADMIN_ORDER_STATUS_LABEL[next]);
      void confirmAction({
        title: `Mark ${order.number} as ${label}?`,
        description:
          "Stock goes back into inventory automatically. This updates the order status and does not delete the order.",
        confirmLabel: `Mark ${label}`,
        successMessage: `${order.number} marked as ${label}.`,
        errorMessage: "Could not update this order.",
        onConfirm: async () => {
          await patchDeskOrder(order.id, { status: next });
          setReload((value) => value + 1);
          setError(null);
        },
      });
      return;
    }
    try {
      await patchDeskOrder(order.id, { status: next });
      setReload((value) => value + 1);
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not update this order.");
    }
  }

  async function changeCall(order: MartOrder, next: CallStatus) {
    try {
      const saved = await patchDeskOrder(order.id, { callStatus: next });
      setDirectory((current) =>
        current
          ? { ...current, items: current.items.map((item) => (item.id === saved.id ? saved : item)) }
          : current,
      );
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not update the call status.",
      );
    }
  }

  async function handleQuickApprovePricing(order: MartOrder) {
    if (approvingId) return;
    setApprovingId(order.id);
    try {
      const saved = await approveOrderPricingReview(order.id);
      setDirectory((current) =>
        current
          ? { ...current, items: current.items.map((item) => (item.id === saved.id ? saved : item)) }
          : current,
      );
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not approve pricing review.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  async function applyBulk() {
    if (selected.length === 0) return;
    if (bulkStatus === "cancelled" || bulkStatus === "returned") {
      const label = tx(ADMIN_ORDER_STATUS_LABEL[bulkStatus]);
      const ids = [...selected];
      void confirmAction({
        title: `Mark ${ids.length} ${ids.length === 1 ? "order" : "orders"} as ${label}?`,
        description:
          "Stock for these orders will be restored. This changes the status and does not delete any order.",
        confirmLabel: `Mark ${label}`,
        successMessage: `Updated ${ids.length} ${ids.length === 1 ? "order" : "orders"} to ${label}.`,
        errorMessage: "Could not update these orders.",
        onConfirm: async () => {
          const results = await bulkOrderStatus(bulkStatus, ids);
          const failed = results.filter((row) => !row.ok);
          setError(failed.length ? failed.map((row) => row.error).filter(Boolean).join(" ") : null);
          setReload((value) => value + 1);
        },
      });
      return;
    }
    try {
      const results = await bulkOrderStatus(bulkStatus, selected);
      const failed = results.filter((row) => !row.ok);
      setError(failed.length ? failed.map((row) => row.error).filter(Boolean).join(" ") : null);
      setReload((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not update these orders.");
    }
  }

  const counts = directory?.statusCounts;
  const metrics = directory?.metrics;
  const allCount = counts ? ORDER_STATUSES.reduce((sum, item) => sum + counts[item], 0) : 0;
  const pageIds = directory?.items.map((order) => order.id) ?? [];
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader
        title={tx("Order List")}
        description={tx(
          "Search by order number, phone, customer, SKU, or tracking. Cancel and return change status without deleting.",
        )}
        action={
          <Link
            href="/admin/orders/new"
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            {tx("Create Order")}
          </Link>
        }
      />

      {/* Compact Metrics Strip from API `metrics` */}
      {metrics ? (
        <section className="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5">
          <MetricCard
            label={tx("Total Orders")}
            value={String(metrics.orders)}
            sub={`${metrics.new} ${tx("new")} · ${metrics.confirmed} ${tx("confirmed")}`}
          />
          <MetricCard
            label={tx("Gross Revenue")}
            value={formatTaka(metrics.revenue)}
            sub={`${metrics.delivered} ${tx("delivered")}`}
          />
          <MetricCard
            label={tx("In Transit")}
            value={String(metrics.inTransit)}
            sub={`${metrics.packed} ${tx("packed")} · ${metrics.shipped} ${tx("shipped")}`}
            tone="indigo"
          />
          <MetricCard
            label={tx("Delivered")}
            value={String(metrics.delivered)}
            sub={
              metrics.orders > 0
                ? `${Math.round((metrics.delivered / metrics.orders) * 100)}% ${tx("of all orders")}`
                : "—"
            }
            tone="emerald"
          />
          <MetricCard
            label={tx("Cancelled / Returned")}
            value={`${metrics.cancelled} / ${metrics.returned}`}
            sub={
              metrics.orders > 0
                ? `${Math.round(((metrics.cancelled + metrics.returned) / metrics.orders) * 100)}% ${tx("loss rate")}`
                : "—"
            }
            tone="rose"
          />
        </section>
      ) : null}

      <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-3.5 sm:p-4">
          {/* Top Search Row + Mobile Filters Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tx("Search order #, phone, name, SKU, tracking...")}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-4 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpenMobile((open) => !open)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {tx("Filters")}
              {activeFilterCount > 0 ? (
                <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>

            {activeFilterCount > 0 || query.trim() ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                {tx("Clear")}
              </button>
            ) : null}
          </div>

          {/* Filters Grid (collapsible on narrow mobile so table stays immediately visible) */}
          <div
            className={cn(
              "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6",
              filtersOpenMobile ? "grid" : "hidden md:grid",
            )}
          >
            <Filter
              label={tx("Channel")}
              value={channel ?? ""}
              onChange={(value) => setParam("channel", value || null)}
            >
              <option value="">{tx("All Channels")}</option>
              <option value="retail">{tx("Retail")}</option>
              <option value="dropship">{tx("Dropship")}</option>
            </Filter>
            <Filter
              label={tx("Partner Status")}
              value={partnerStatus ?? ""}
              onChange={(value) => setParam("partner_status", value || null)}
            >
              <option value="">{tx("All Partner Statuses")}</option>
              <option value="pending_partner">{tx("Awaiting partner")}</option>
              <option value="sent_to_implesia">{tx("Sent to Implesia")}</option>
              <option value="self_fulfilled">{tx("Self-fulfilled")}</option>
            </Filter>
            <Filter
              label={tx("Source")}
              value={origin ?? ""}
              onChange={(value) => setParam("origin", value || null)}
            >
              <option value="">{tx("All Sources")}</option>
              <option value="online">{tx("Online")}</option>
              <option value="offline">{tx("Offline")}</option>
            </Filter>
            <Filter
              label={tx("Payment Status")}
              value={paymentStatus ?? ""}
              onChange={(value) => setParam("payment_status", value || null)}
            >
              <option value="">{tx("Any Status")}</option>
              {PAYMENT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {tx(PAYMENT_STATUS_LABEL[item])}
                </option>
              ))}
            </Filter>
            <Filter
              label={tx("Call Status")}
              value={callStatus ?? ""}
              onChange={(value) => setParam("call_status", value || null)}
            >
              <option value="">{tx("Any Call Status")}</option>
              {CALL_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {tx(CALL_STATUS_LABEL[item])}
                </option>
              ))}
            </Filter>
            <Filter
              label={tx("Sort By")}
              value={sort}
              onChange={(value) => setParam("sort", value === "newest" ? null : value)}
            >
              {SORTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {tx(item.label)}
                </option>
              ))}
            </Filter>
            <Filter
              label={tx("Payment Method")}
              value={paymentMethod ?? ""}
              onChange={(value) => setParam("payment_method", value || null)}
            >
              <option value="">{tx("Any Method")}</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {tx(PAYMENT_METHOD_LABEL[method])}
                </option>
              ))}
            </Filter>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Partner Shop")}
              <input
                value={shop}
                onChange={(event) => setParam("shop", event.target.value || null)}
                placeholder={tx("Filter by shop...")}
                className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Courier")}
              <input
                value={courier}
                onChange={(event) => setParam("courier", event.target.value || null)}
                placeholder={tx("e.g. Steadfast")}
                className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("From Date")}
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setParam("date_from", event.target.value || null)}
                className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("To Date")}
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setParam("date_to", event.target.value || null)}
                className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
              />
            </label>
          </div>

          {rangeError ? <p className="text-sm font-medium text-rose-600">{rangeError}</p> : null}

          {/* Status Tabs */}
          <div className="flex gap-1 overflow-x-auto pb-0.5">
            <StatusTab href={hrefFor()} label={tx("All")} count={allCount} active={!status} />
            {ORDER_STATUSES.map((item) => (
              <StatusTab
                key={item}
                href={hrefFor(item)}
                label={tx(ADMIN_ORDER_STATUS_LABEL[item])}
                count={counts?.[item] ?? 0}
                active={status === item}
              />
            ))}
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selected.length > 0 ? (
          <div className="flex flex-col gap-2.5 border-b border-indigo-100 bg-indigo-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex w-fit items-center rounded-md bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              {selected.length} {tx("selected")}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  aria-label={tx("Bulk status")}
                  value={bulkStatus}
                  onChange={(event) => setBulkStatus(event.target.value as OrderStatus)}
                  className="h-8 appearance-none rounded-md border border-slate-200 bg-white pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-xs outline-none focus:border-indigo-400"
                >
                  {ORDER_STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {tx(ADMIN_ORDER_STATUS_LABEL[item])}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
              <button
                type="button"
                onClick={() => void applyBulk()}
                className="h-8 rounded-md bg-indigo-600 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                {tx("Apply")}
              </button>
              <div className="mx-1 hidden h-4 w-px bg-slate-300 sm:block" />
              <div className="relative">
                <select
                  aria-label={tx("Print kind")}
                  value={printKind}
                  onChange={(event) => setPrintKind(event.target.value)}
                  className="h-8 appearance-none rounded-md border border-slate-200 bg-white pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-xs outline-none focus:border-indigo-400"
                >
                  <option value="invoice">{tx("Invoice")}</option>
                  <option value="label">{tx("Shipping Label")}</option>
                  <option value="both">{tx("Invoice & Label")}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
              <Link
                href={`/admin/orders/print?ids=${selected.join(",")}&kind=${printKind}`}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                {tx("Print Selected")}
              </Link>
            </div>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="bg-rose-50 px-5 py-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        ) : null}
        {!directory && !error && !rangeError ? (
          <div className="h-44 animate-pulse bg-slate-50" aria-busy="true" />
        ) : null}
        {directory && directory.items.length === 0 ? (
          <AdminEmpty title={tx("No orders match")} detail="Try another status or clear the filters." />
        ) : null}

        {/* Responsive Mobile Cards (<md) + Full Desktop Table (md+) */}
        {directory && directory.items.length > 0 ? (
          <>
            <div className="divide-y divide-slate-100 md:hidden">
              {directory.items.map((order, index) => (
                <OrderMobileCard
                  key={order.id}
                  rowNumber={(page - 1) * 20 + index + 1}
                  order={order}
                  isUnread={unreadIds.includes(order.id)}
                  selected={selected.includes(order.id)}
                  copiedKey={copiedKey}
                  canWriteOrders={canWriteOrders}
                  approvingPricing={approvingId === order.id}
                  onCopy={copyValue}
                  onSelect={(on) =>
                    setSelected((current) =>
                      on ? [...current, order.id] : current.filter((id) => id !== order.id),
                    )
                  }
                  onStatus={changeStatus}
                  onCall={changeCall}
                  onApprovePricing={handleQuickApprovePricing}
                  onOpenNote={setNoteOrder}
                  canDelete={canDelete}
                  onDelete={() =>
                    setDeleteTarget({
                      entity: "order",
                      id: order.id,
                      label: order.number,
                    })
                  }
                />
              ))}
            </div>
            <div className="hidden w-full overflow-x-auto md:block">
              <table className="w-full min-w-[72rem] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="sticky left-0 z-20 w-[188px] border-r border-slate-200/80 bg-slate-50 px-3 py-3 font-semibold">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          aria-label={tx("Select all on this page")}
                          onChange={() => setSelected(allSelected ? [] : pageIds)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{tx("Order & Partner")}</span>
                      </div>
                    </th>
                    <th className="min-w-[195px] px-3 py-3 font-semibold">{tx("Customer & Risk")}</th>
                    <th className="min-w-[235px] px-3 py-3 font-semibold">{tx("Items & Weight")}</th>
                    <th className="min-w-[165px] px-3 py-3 font-semibold">{tx("Amount & Payment")}</th>
                    <th className="min-w-[160px] px-3 py-3 font-semibold">{tx("Courier & Tracking")}</th>
                    <th className="min-w-[185px] px-3 py-3 font-semibold">{tx("Status, Call & Reason")}</th>
                    <th className="min-w-[110px] px-3 py-3 text-right font-semibold">{tx("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {directory.items.map((order, index) => (
                    <OrderRow
                      key={order.id}
                      rowNumber={(page - 1) * 20 + index + 1}
                      order={order}
                      isUnread={unreadIds.includes(order.id)}
                      selected={selected.includes(order.id)}
                      copiedKey={copiedKey}
                      canWriteOrders={canWriteOrders}
                      approvingPricing={approvingId === order.id}
                      onCopy={copyValue}
                      onSelect={(on) =>
                        setSelected((current) =>
                          on ? [...current, order.id] : current.filter((id) => id !== order.id),
                        )
                      }
                      onStatus={changeStatus}
                      onCall={changeCall}
                      onApprovePricing={handleQuickApprovePricing}
                      onOpenNote={setNoteOrder}
                      canDelete={canDelete}
                      onDelete={() =>
                        setDeleteTarget({
                          entity: "order",
                          id: order.id,
                          label: order.number,
                        })
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        {/* Pagination */}
        {directory ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs font-medium text-slate-500">
            <span className="tabular-nums">
              {tx("Showing")} <strong className="text-slate-800">{directory.items.length}</strong>{" "}
              {tx("of")} <strong className="text-slate-800">{directory.total}</strong> ·{" "}
              {tx("Page")} {directory.page} {tx("of")} {Math.max(1, directory.pages)}
            </span>
            {directory.pages > 1 ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => setParam("page", String(page - 1))}
                >
                  {tx("Previous")}
                </button>
                <button
                  type="button"
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
                  disabled={page >= directory.pages}
                  onClick={() => setParam("page", String(page + 1))}
                >
                  {tx("Next")}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Quick Note & Address Peek Modal */}
      {noteOrder ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {noteOrder.number} · {tx("Quick Ops Details")}
              </h3>
              <button
                type="button"
                onClick={() => setNoteOrder(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <p className="font-semibold text-slate-500">{tx("Full Address")}</p>
                <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-800">
                  {noteOrder.address} ({noteOrder.area}, {noteOrder.district})
                </p>
              </div>
              {noteOrder.notes ? (
                <div>
                  <p className="font-semibold text-slate-500">{tx("Order Notes")}</p>
                  <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-800">
                    {noteOrder.notes}
                  </p>
                </div>
              ) : null}
              {noteOrder.partnerSummary ? (
                <div>
                  <p className="font-semibold text-slate-500">{tx("Partner")}</p>
                  <div className="mt-1 flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50/50 p-2.5">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {noteOrder.partnerSummary.partnerName} ({noteOrder.partnerSummary.shopName})
                      </p>
                      <p className="font-mono text-slate-600">
                        {noteOrder.partnerSummary.partnerPhone} · {noteOrder.partnerSummary.partnerPlan}
                      </p>
                    </div>
                    <Link
                      href={noteOrder.partnerSummary.profileUrl}
                      className="font-semibold text-indigo-700 hover:underline"
                    >
                      {tx("Profile →")}
                    </Link>
                  </div>
                </div>
              ) : null}
              {noteOrder.closureReason ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-900">
                  <p className="font-bold uppercase text-[10px] text-rose-700">
                    {noteOrder.closureReason.type === "returned"
                      ? tx("Return Reason")
                      : tx("Cancellation Reason")}
                  </p>
                  <p className="mt-0.5 font-semibold">{noteOrder.closureReason.label}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <ImpactDeleteModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => setReload((value) => value + 1)}
      />
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  tone = "slate",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "slate" | "indigo" | "emerald" | "rose";
}) {
  const valueColor =
    tone === "indigo"
      ? "text-indigo-700"
      : tone === "emerald"
        ? "text-emerald-700"
        : tone === "rose"
          ? "text-rose-700"
          : "text-slate-900";

  return (
    <div className="min-w-[148px] shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] sm:min-w-0">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <p className={cn("mt-0.5 text-lg font-bold tabular-nums", valueColor)}>{value}</p>
      <p className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</p>
    </div>
  );
}

function Filter({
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
          onChange={(event) => onChange(event.target.value)}
          className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
      </div>
    </label>
  );
}

function StatusTab({
  href,
  label,
  count,
  active,
}: {
  href: string;
  label: string;
  count: number;
  active: boolean;
}) {
  const { tx } = useI18n();
  return (
    <Link
      href={href}
      className={cn(
        "group relative inline-flex shrink-0 items-center gap-1.5 rounded-t-md px-3 py-2 text-xs font-medium transition-colors sm:text-sm",
        active ? "text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
      )}
    >
      {tx(label)}
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors",
          active
            ? "bg-indigo-100 text-indigo-700"
            : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700",
        )}
      >
        {count}
      </span>
      {active ? (
        <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-t-full bg-indigo-600" />
      ) : null}
    </Link>
  );
}

function statusOptions(order: MartOrder) {
  const next = order.nextStatuses ?? nextOrderStatuses(order.status, null);
  return [order.status, ...next.filter((item) => item !== order.status)];
}

function OrderRow({
  rowNumber,
  order,
  isUnread,
  selected,
  copiedKey,
  canWriteOrders,
  approvingPricing,
  onCopy,
  onSelect,
  onStatus,
  onCall,
  onApprovePricing,
  onOpenNote,
  canDelete,
  onDelete,
}: {
  rowNumber: number;
  order: MartOrder;
  isUnread: boolean;
  selected: boolean;
  copiedKey: string | null;
  canWriteOrders: boolean;
  approvingPricing: boolean;
  onCopy: (key: string, value: string) => void;
  onSelect: (on: boolean) => void;
  onStatus: (order: MartOrder, status: OrderStatus) => void;
  onCall: (order: MartOrder, status: CallStatus) => void;
  onApprovePricing: (order: MartOrder) => void;
  onOpenNote: (order: MartOrder) => void;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const { tx } = useI18n();
  const isNewStatus = order.status === "new" || order.status === "pending";
  const isDropship = Boolean(order.dropshipperId || order.channel === "dropship");
  const partner = order.partnerSummary ?? null;
  const wallet = order.walletSettlement ?? null;
  const courierRisk = order.courierRiskSummary ?? null;
  const closure = order.closureReason ?? null;
  const needsPricingReview = Boolean(order.needsAdminReview || wallet?.pricingReviewRequired);
  const firstItem = order.items[0];
  const extraItems = Math.max(0, order.items.length - 1);
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const partialDueDelivered = order.status === "delivered" && order.dueAmount > 0;

  const rawTrack = (order.trackingNumber || "").trim();
  const isTrackUrl = /^https?:\/\//i.test(rawTrack);
  const trackHref = isTrackUrl
    ? rawTrack
    : rawTrack && (order.courierName || "").toLowerCase().includes("steadfast")
      ? `https://steadfast.com.bd/t/${encodeURIComponent(rawTrack)}`
      : null;
  const needsCourierBooking = !rawTrack && (order.status === "confirmed" || order.status === "packed");

  const stickyBg = isUnread
    ? "bg-emerald-50/95 group-hover:bg-emerald-100/80"
    : isNewStatus
      ? "bg-sky-50/95 group-hover:bg-sky-100/70"
      : "bg-white group-hover:bg-slate-50";

  const rowHighlight = isUnread
    ? "border-l-[3px] border-l-emerald-500 bg-emerald-50/70 hover:bg-emerald-100/50"
    : isNewStatus
      ? "border-l-[3px] border-l-sky-400 bg-sky-50/50 hover:bg-sky-100/40"
      : "border-l-[3px] border-l-transparent hover:bg-slate-50/80";

  return (
    <tr className={cn("group transition-colors", rowHighlight)}>
      {/* 1. Sticky Order & Partner Column */}
      <td
        className={cn(
          "sticky left-0 z-10 border-r border-slate-200/70 px-3 py-3 align-top transition-colors",
          stickyBg,
        )}
      >
        <div className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={selected}
            aria-label={`Select ${order.number}`}
            onChange={(event) => onSelect(event.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-medium tabular-nums text-slate-400">
                #{rowNumber}
              </span>
              <Link
                href={`/admin/orders/${order.id}`}
                className="font-mono text-xs font-bold text-slate-900 transition-colors hover:text-indigo-600"
              >
                {order.number}
              </Link>
              <button
                type="button"
                onClick={() => void onCopy(`ord:${order.id}`, order.number)}
                className="text-slate-400 hover:text-slate-700"
                title={tx("Copy order number")}
              >
                {copiedKey === `ord:${order.id}` ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>

            <div className="text-[11px] font-medium tabular-nums text-slate-500">
              {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {isUnread ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                  <span className="size-1.5 animate-pulse rounded-full bg-white" aria-hidden />
                  {tx("New")}
                </span>
              ) : null}
              <OriginBadge origin={order.origin} />
              {isDropship ? (
                <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200/80">
                  {partner ? partner.partnerPlan : tx("Dropship")}
                </span>
              ) : null}
              {order.printedAt ? (
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  {tx("Printed")}
                </span>
              ) : null}
              {order.duplicateWarning ? (
                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                  {tx("Dup!")}
                </span>
              ) : null}
            </div>

            {partner || order.whiteLabelShopName ? (
              <div className="truncate text-[11px] font-semibold text-indigo-700" title={partner?.partnerName || order.whiteLabelShopName || ""}>
                {partner ? (
                  <Link href={partner.profileUrl} className="hover:underline">
                    {partner.shopName}
                  </Link>
                ) : (
                  order.whiteLabelShopName
                )}
              </div>
            ) : null}
          </div>
        </div>
      </td>

      {/* 2. Customer, Location & F1 Risk */}
      <td className="px-3 py-3 align-top">
        <div className="max-w-[220px] space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-slate-900">
              {order.customerName}
            </span>
            {courierRisk && courierRisk.overallSuccessRate != null ? (
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ring-1 ring-inset",
                  riskPillClass(courierRisk.riskLevel),
                )}
                title={`BD Courier Ratio: ${courierRisk.overallSuccessRate}% (${courierRisk.deliveredParcels}/${courierRisk.totalParcels})`}
              >
                BD {Math.round(courierRisk.overallSuccessRate)}%
              </span>
            ) : order.customerHistory ? (
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                  order.customerHistory.returnedCancelled > 0
                    ? "bg-amber-100 text-amber-900"
                    : "bg-slate-100 text-slate-600",
                )}
                title={`${order.customerHistory.delivered} delivered / ${order.customerHistory.totalOrders} orders`}
              >
                {order.customerHistory.delivered}/{order.customerHistory.totalOrders}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <a
              href={`tel:${order.phone}`}
              className="inline-flex items-center gap-1 font-mono text-xs font-medium text-slate-700 hover:text-indigo-600"
            >
              <Phone className="h-3 w-3 text-slate-400" />
              {order.phone}
            </a>
            <button
              type="button"
              onClick={() => void onCopy(`ph:${order.id}`, order.phone)}
              className="text-slate-400 hover:text-slate-700"
              title={tx("Copy phone")}
            >
              {copiedKey === `ph:${order.id}` ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
            {order.notes || partner ? (
              <button
                type="button"
                onClick={() => onOpenNote(order)}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                <FileText className="h-3 w-3" />
                {tx("Note")}
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="truncate" title={order.address}>
              {[order.area, order.district].filter(Boolean).join(", ")}
            </span>
            <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] font-medium text-slate-600">
              {order.deliveryZone === "inside" ? tx("Inside") : tx("Outside")}
            </span>
          </div>
        </div>
      </td>

      {/* 3. Items & Weight */}
      <td className="px-3 py-3 align-top">
        {firstItem ? (
          <div className="flex max-w-[250px] items-start gap-2.5">
            <OrderItemThumbnail
              imageSrc={firstItem.imageSrc}
              title={firstItem.title}
              href={resolveOrderItemProductHref(firstItem)}
              size="sm"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-xs">
                <OrderItemTitleLink item={firstItem} extraCount={extraItems} />
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-semibold tabular-nums text-slate-800">
                  ×{totalQty}
                </span>
                {firstItem.selection.slice(0, 2).map((sel, i) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    {sel.swatch ? (
                      <span
                        className="size-2.5 rounded-full border border-slate-300"
                        style={{ backgroundColor: sel.swatch }}
                      />
                    ) : null}
                    <span>{sel.label}</span>
                  </span>
                ))}
                {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                  <span className="tabular-nums">· {formatWeight(order.totalWeightGrams)}</span>
                ) : null}
              </div>
              {firstItem.sku ? (
                <p className="truncate font-mono text-[10px] text-slate-400">{firstItem.sku}</p>
              ) : null}
            </div>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>

      {/* 4. Amount, Payment & Dropship Profit/Wallet */}
      <td className="px-3 py-3 align-top whitespace-nowrap">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold tabular-nums text-slate-900">
              {formatTaka(order.total)}
            </span>
            <PaymentBadge method={order.paymentMethod} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <PaymentStatusBadge status={order.paymentStatus} />
            {order.dueAmount > 0 ? (
              <span
                className={cn(
                  "text-[11px] font-bold tabular-nums",
                  partialDueDelivered ? "text-rose-600" : "text-slate-700",
                )}
              >
                {tx("Due")} {formatTaka(order.dueAmount)}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-700">{tx("Cleared")}</span>
            )}
          </div>
          {isDropship ? (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span
                className={cn(
                  "text-[11px] font-bold tabular-nums",
                  wallet?.status === "clawed_back"
                    ? "text-rose-600 line-through"
                    : "text-emerald-700",
                )}
              >
                +{formatTaka(order.dropshipProfitAmount ?? 0)}
              </span>
              {wallet ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
                    walletPillClass(wallet.status),
                  )}
                >
                  {titleCase(wallet.status)}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </td>

      {/* 5. Courier & Smart Tracking */}
      <td className="px-3 py-3 align-top">
        <div className="space-y-1">
          {rawTrack ? (
            <>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-800">
                  {order.courierName || "Steadfast"}
                </span>
                <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  {tx("Booked")}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {trackHref ? (
                  <a
                    href={trackHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-[130px] items-center gap-0.5 truncate font-mono text-[11px] font-medium text-indigo-600 hover:underline"
                    title={rawTrack}
                  >
                    <span className="truncate">{isTrackUrl ? tx("Steadfast Link") : rawTrack}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span
                    className="max-w-[130px] truncate font-mono text-[11px] font-medium text-slate-700"
                    title={rawTrack}
                  >
                    {rawTrack}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void onCopy(`trk:${order.id}`, rawTrack)}
                  className="text-slate-400 hover:text-slate-700"
                  title={tx("Copy tracking")}
                >
                  {copiedKey === `trk:${order.id}` ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            </>
          ) : needsCourierBooking ? (
            <>
              <div className="font-semibold text-slate-800">
                {order.courierName || "Steadfast"}
              </div>
              <Link
                href={`/admin/orders/${order.id}`}
                className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100"
              >
                {tx("Not Booked →")}
              </Link>
            </>
          ) : (
            <span className="text-[11px] text-slate-400">
              {order.courierName || tx("No courier")}
            </span>
          )}
        </div>
      </td>

      {/* 6. Status, Call, Dropship Flags & Return/Cancel Reason */}
      <td className="px-3 py-3 align-top">
        <div className="space-y-1.5">
          <StatusSelect order={order} onStatus={onStatus} />
          <CallSelect order={order} onCall={onCall} />

          <div className="flex flex-wrap gap-1">
            {order.partnerFulfillmentStatus === "pending_partner" ? (
              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {tx("DO NOT PACK")}
              </span>
            ) : order.partnerFulfillmentStatus === "sent_to_implesia" ? (
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                {tx("Sent to Implesia")}
              </span>
            ) : order.partnerFulfillmentStatus === "self_fulfilled" ? (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                {tx("Self-fulfilled")}
              </span>
            ) : null}

            {needsPricingReview ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                {tx("Pricing Review")}
              </span>
            ) : null}

            {order.callToConfirmFlag ? (
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                {tx("Call Req")}
              </span>
            ) : null}
          </div>

          {closure ? (
            <p
              className="max-w-[180px] text-[11px] font-medium leading-snug text-rose-700"
              title={closure.label}
            >
              {tx("Reason:")} {closure.label}
            </p>
          ) : null}
        </div>
      </td>

      {/* 7. Quick Actions */}
      <td className="px-3 py-3 text-right align-top whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-1">
          {needsPricingReview && canWriteOrders ? (
            <button
              type="button"
              disabled={approvingPricing}
              onClick={() => onApprovePricing(order)}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-amber-600 px-2 text-[11px] font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
              title={tx("Approve pricing review")}
            >
              <ShieldCheck className="h-3 w-3" />
              {approvingPricing ? "…" : tx("Approve")}
            </button>
          ) : null}

          <Link
            href={`/admin/orders/print?ids=${order.id}&kind=both`}
            className="inline-grid size-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
            title={tx("Print Invoice & Label")}
          >
            <Printer className="h-3.5 w-3.5" />
          </Link>

          <Link
            href={`/admin/orders/${order.id}`}
            className="inline-grid size-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
            title={tx("View order details")}
          >
            <ChevronRight className="h-4 w-4" />
          </Link>

          {canDelete ? (
            <button
              type="button"
              title={tx("Delete order (Admin only)")}
              aria-label={`Delete order ${order.number}`}
              onClick={onDelete}
              className="inline-grid size-7 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

function StatusSelect({
  order,
  onStatus,
}: {
  order: MartOrder;
  onStatus: (order: MartOrder, status: OrderStatus) => void;
}) {
  const { tx } = useI18n();
  const options = statusOptions(order);
  const colorClass = STATUS_COLORS[order.status] || "bg-slate-50 text-slate-700 border-slate-200";

  return (
    <div className="relative">
      <select
        aria-label={`Status for ${order.number}`}
        value={order.status}
        disabled={options.length <= 1}
        onChange={(event) => onStatus(order, event.target.value as OrderStatus)}
        className={cn(
          "h-7 w-full appearance-none rounded-md border pl-2 pr-6 text-[11px] font-semibold outline-none transition focus:ring-2 focus:ring-inset focus:ring-indigo-500 disabled:opacity-65",
          colorClass,
        )}
      >
        {options.map((status) => (
          <option key={status} value={status}>
            {tx(ADMIN_ORDER_STATUS_LABEL[status])}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 opacity-60" />
    </div>
  );
}

function CallSelect({
  order,
  onCall,
}: {
  order: MartOrder;
  onCall: (order: MartOrder, status: CallStatus) => void;
}) {
  const { tx } = useI18n();
  const tone =
    order.callStatus === "fake"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : order.callStatus === "confirmed"
        ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
        : order.callStatus === "no_answer"
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-slate-200 bg-white text-slate-700";

  return (
    <div className="relative">
      <select
        aria-label={`Call status for ${order.number}`}
        value={order.callStatus}
        onChange={(event) => onCall(order, event.target.value as CallStatus)}
        className={cn(
          "h-7 w-full appearance-none rounded-md border pl-2 pr-6 text-[11px] font-medium outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100",
          tone,
        )}
      >
        {CALL_STATUSES.map((status) => (
          <option key={status} value={status}>
            {tx(CALL_STATUS_LABEL[status])}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 opacity-60" />
    </div>
  );
}

function OrderMobileCard({
  rowNumber,
  order,
  isUnread,
  selected,
  copiedKey,
  canWriteOrders,
  approvingPricing,
  onCopy,
  onSelect,
  onStatus,
  onCall,
  onApprovePricing,
  onOpenNote,
  canDelete,
  onDelete,
}: {
  rowNumber: number;
  order: MartOrder;
  isUnread: boolean;
  selected: boolean;
  copiedKey: string | null;
  canWriteOrders: boolean;
  approvingPricing: boolean;
  onCopy: (key: string, value: string) => void;
  onSelect: (on: boolean) => void;
  onStatus: (order: MartOrder, status: OrderStatus) => void;
  onCall: (order: MartOrder, status: CallStatus) => void;
  onApprovePricing: (order: MartOrder) => void;
  onOpenNote: (order: MartOrder) => void;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const { tx } = useI18n();
  const isNewStatus = order.status === "new" || order.status === "pending";
  const partner = order.partnerSummary ?? null;
  const wallet = order.walletSettlement ?? null;
  const courierRisk = order.courierRiskSummary ?? null;
  const needsPricingReview = Boolean(order.needsAdminReview || wallet?.pricingReviewRequired);
  const firstItem = order.items[0];
  const extraItems = Math.max(0, order.items.length - 1);
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      className={cn(
        "space-y-2.5 p-3.5 text-xs transition-colors",
        isUnread
          ? "border-l-[3px] border-l-emerald-500 bg-emerald-50/50"
          : isNewStatus
            ? "border-l-[3px] border-l-sky-400 bg-sky-50/35"
            : "bg-white",
      )}
    >
      {/* Top row: Checkbox, Order #, Date, Total */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <input
            type="checkbox"
            checked={selected}
            aria-label={`Select ${order.number}`}
            onChange={(event) => onSelect(event.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-medium tabular-nums text-slate-400">
                #{rowNumber}
              </span>
              <Link
                href={`/admin/orders/${order.id}`}
                className="font-mono text-xs font-bold text-slate-900 hover:text-indigo-600"
              >
                {order.number}
              </Link>
              <button
                type="button"
                onClick={() => void onCopy(`m-ord:${order.id}`, order.number)}
                className="text-slate-400 hover:text-slate-700"
                title={tx("Copy order number")}
              >
                {copiedKey === `m-ord:${order.id}` ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
            <p className="text-[11px] tabular-nums text-slate-500">
              {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-bold tabular-nums text-slate-900">
            {formatTaka(order.total)}
          </p>
          <div className="mt-0.5 flex items-center justify-end gap-1">
            <PaymentBadge method={order.paymentMethod} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
        </div>
      </div>

      {/* Product Thumbnail + Clickable Link */}
      {firstItem ? (
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2">
          <OrderItemThumbnail
            imageSrc={firstItem.imageSrc}
            title={firstItem.title}
            href={resolveOrderItemProductHref(firstItem)}
            size="sm"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="truncate text-xs">
              <OrderItemTitleLink item={firstItem} extraCount={extraItems} />
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-semibold tabular-nums text-slate-800">
                ×{totalQty}
              </span>
              {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                <span className="tabular-nums">{formatWeight(order.totalWeightGrams)}</span>
              ) : null}
              {firstItem.sku ? (
                <span className="truncate font-mono text-[10px] text-slate-400">
                  {firstItem.sku}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Customer & badges */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-semibold text-slate-900">{order.customerName}</span>
            {courierRisk && courierRisk.overallSuccessRate != null ? (
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ring-1 ring-inset",
                  riskPillClass(courierRisk.riskLevel),
                )}
              >
                BD {Math.round(courierRisk.overallSuccessRate)}%
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-600">
            <a href={`tel:${order.phone}`} className="font-mono hover:text-indigo-600">
              {order.phone}
            </a>
            <span className="truncate text-slate-500">
              {[order.area, order.district].filter(Boolean).join(", ")}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <OriginBadge origin={order.origin} />
          {partner ? (
            <Link
              href={partner.profileUrl}
              className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
            >
              {partner.shopName}
            </Link>
          ) : null}
          {order.notes || partner ? (
            <button
              type="button"
              onClick={() => onOpenNote(order)}
              className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600"
            >
              <FileText className="h-3 w-3" />
              {tx("Note")}
            </button>
          ) : null}
        </div>
      </div>

      {/* Inline Status + Call + Actions */}
      <div className="grid grid-cols-2 gap-2">
        <StatusSelect order={order} onStatus={onStatus} />
        <CallSelect order={order} onCall={onCall} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <div className="text-[11px] font-semibold tabular-nums">
          {order.dueAmount > 0 ? (
            <span className="text-slate-700">
              {tx("Due")} {formatTaka(order.dueAmount)}
            </span>
          ) : (
            <span className="text-emerald-700">{tx("Cleared")}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {needsPricingReview && canWriteOrders ? (
            <button
              type="button"
              disabled={approvingPricing}
              onClick={() => onApprovePricing(order)}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-amber-600 px-2 text-[11px] font-semibold text-white"
            >
              <ShieldCheck className="h-3 w-3" />
              {approvingPricing ? "…" : tx("Approve")}
            </button>
          ) : null}
          <Link
            href={`/admin/orders/print?ids=${order.id}&kind=both`}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700"
          >
            <Printer className="h-3 w-3" />
            {tx("Print")}
          </Link>
          <Link
            href={`/admin/orders/${order.id}`}
            className="inline-flex h-7 items-center gap-0.5 rounded-md bg-slate-900 px-2.5 text-[11px] font-semibold text-white"
          >
            {tx("Details")}
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          {canDelete ? (
            <button
              type="button"
              aria-label={`Delete order ${order.number}`}
              onClick={onDelete}
              className="inline-grid size-7 place-items-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}