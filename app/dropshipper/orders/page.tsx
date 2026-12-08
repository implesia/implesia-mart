"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  checkDropshipBuyerFraud,
  getDropshipOrderDetail,
  getDropshipOrderTracking,
  getDropshipOrderTrackingLink,
  listDropshipOrders,
  type DropshipOrderDetail,
  type DropshipOrderSummary,
  type DropshipOrderTracking,
  type DropshipperFraudCheckResult,
  type PartnerOrderTrackingLink,
} from "@/lib/mart-api/dropshipper";
import {
  sendOrderToImplesia,
  updateSelfFulfilledOrderStatus,
} from "@/lib/mart-api/dropshipper-hybrid";
import { bulkConfirmDropshipOrders } from "@/lib/mart-api/dropshipper-portal-ux";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

import { OrderRiskBadge } from "@/components/orders/order-risk-badge";
import { useDropshipperPortal } from "../_components/dropshipper-shell";

type FilterTab =
  | "all"
  | "pending_partner"
  | "sent_to_implesia"
  | "self_fulfilled"
  | "delivered"
  | "returned";

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending_partner", label: "Pending Confirmation" },
  { value: "sent_to_implesia", label: "Sent to Implesia" },
  { value: "self_fulfilled", label: "Self-Fulfilled" },
  { value: "delivered", label: "Delivered" },
  { value: "returned", label: "Returned" },
];

const SELF_STATUSES = [
  "new",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;

function orderStatusBadge(
  isPendingPartner: boolean,
  status: string,
  tx: (s: string) => string,
): { label: string; className: string } {
  if (isPendingPartner) {
    return {
      label: tx("Awaiting your confirmation"),
      className: "bg-amber-100 text-amber-900",
    };
  }
  switch (status) {
    case "delivered":
      return { label: tx("Delivered"), className: "bg-emerald-100 text-emerald-800" };
    case "shipped":
      return { label: tx("Shipped"), className: "bg-sky-100 text-sky-800" };
    case "packed":
      return { label: tx("Packed"), className: "bg-indigo-100 text-indigo-800" };
    case "returned":
      return { label: tx("Returned"), className: "bg-rose-100 text-rose-800" };
    case "cancelled":
      return { label: tx("Cancelled"), className: "bg-slate-200 text-slate-700" };
    case "confirmed":
    case "new":
      return { label: tx("Sent to Implesia"), className: "bg-[#d6f7f5] text-[#0b5e56]" };
    default:
      return { label: status, className: "bg-slate-100 text-slate-700" };
  }
}

function MyOrdersContent() {
  const { tx } = useI18n();
  const { profile } = useDropshipperPortal();
  const searchParams = useSearchParams();
  const createdBanner = searchParams.get("created");

  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const [items, setItems] = useState<DropshipOrderSummary[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [busyOrder, setBusyOrder] = useState<string | null>(null);
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [fraudMap, setFraudMap] = useState<Record<string, DropshipperFraudCheckResult>>({});
  const [fraudLoading, setFraudLoading] = useState<string | null>(null);

  const [trackingModal, setTrackingModal] = useState<DropshipOrderTracking | null>(null);
  const [shareLinkModal, setShareLinkModal] = useState<PartnerOrderTrackingLink | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<DropshipOrderDetail | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const apiStatus = tab === "delivered" || tab === "returned" ? tab : undefined;

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await listDropshipOrders({
          status: apiStatus,
          q: q || undefined,
          page,
          pageSize: 30,
        });
        if (!active) return;
        setItems(res.items);
        setPages(res.pages);
        setSelectedOrders([]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load orders.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [apiStatus, page, q, reloadTick]);

  const filteredItems = useMemo(() => {
    if (tab === "pending_partner") {
      return items.filter(
        (o) => o.fulfillmentOwner === "implesia" && o.partnerFulfillmentStatus === "pending_partner",
      );
    }
    if (tab === "sent_to_implesia") {
      return items.filter(
        (o) => o.fulfillmentOwner === "implesia" && o.partnerFulfillmentStatus !== "pending_partner",
      );
    }
    if (tab === "self_fulfilled") {
      return items.filter((o) => o.fulfillmentOwner === "partner");
    }
    return items;
  }, [items, tab]);

  const pendingConfirmable = useMemo(
    () =>
      filteredItems.filter(
        (o) =>
          o.fulfillmentOwner === "implesia" &&
          o.partnerFulfillmentStatus === "pending_partner" &&
          !o.needsAdminReview,
      ),
    [filteredItems],
  );

  function toggleOrderSelection(orderNumber: string) {
    setSelectedOrders((prev) =>
      prev.includes(orderNumber) ? prev.filter((x) => x !== orderNumber) : [...prev, orderNumber],
    );
  }

  function toggleSelectAllPending() {
    if (selectedOrders.length === pendingConfirmable.length) {
      setSelectedOrders([]);
    } else {
      setSelectedOrders(pendingConfirmable.map((o) => o.number));
    }
  }

  async function handleBulkConfirm() {
    if (selectedOrders.length === 0) return;
    setBulkBusy(true);
    setError("");
    setActionMsg("");
    try {
      const res = await bulkConfirmDropshipOrders(selectedOrders);
      setSelectedOrders([]);
      setActionMsg(
        `${tx("Confirmed & sent:")} ${res.confirmed.length}${
          res.failed.length > 0 ? ` · ${tx("Failed:")} ${res.failed.length}` : ""
        }`,
      );
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk confirm failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSendToImplesia(orderNumber: string) {
    setBusyOrder(orderNumber);
    setError("");
    setActionMsg("");
    try {
      await sendOrderToImplesia(orderNumber);
      setActionMsg(`Order #${orderNumber} confirmed and sent to Implesia Warehouse for packing!`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to forward order.");
    } finally {
      setBusyOrder(null);
    }
  }

  async function handleSelfStatusChange(
    orderNumber: string,
    nextStatus: (typeof SELF_STATUSES)[number],
  ) {
    setBusyOrder(orderNumber);
    setError("");
    try {
      await updateSelfFulfilledOrderStatus(orderNumber, nextStatus);
      setActionMsg(`Updated order #${orderNumber} status to ${nextStatus}.`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order status.");
    } finally {
      setBusyOrder(null);
    }
  }

  async function handleCheckFraud(orderId: string, phone: string) {
    setFraudLoading(orderId);
    try {
      const res = await checkDropshipBuyerFraud(phone);
      setFraudMap((prev) => ({ ...prev, [orderId]: res }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fraud check failed.");
    } finally {
      setFraudLoading(null);
    }
  }

  async function openTracking(orderNumber: string) {
    setModalLoading(true);
    try {
      const trk = await getDropshipOrderTracking(orderNumber);
      setTrackingModal(trk);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tracking.");
    } finally {
      setModalLoading(false);
    }
  }

  async function openInvoice(orderNumber: string) {
    setModalLoading(true);
    try {
      const detail = await getDropshipOrderDetail(orderNumber);
      setInvoiceModal(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load invoice preview.");
    } finally {
      setModalLoading(false);
    }
  }

  async function openShareTrackingLink(orderNumber: string) {
    setModalLoading(true);
    setError("");
    try {
      const link = await getDropshipOrderTrackingLink(orderNumber);
      setShareLinkModal(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate tracking link.");
    } finally {
      setModalLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("All Orders")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Verify buyers with Steadfast Fraud Check, forward Implesia orders in 1 click, or manage self-fulfilled external orders.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dropshipper/orders/incomplete"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="shopping_cart_checkout" className="text-[16px]" />
            {tx("Incomplete Carts")}
          </Link>
          <Link
            href="/dropshipper/orders/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
          >
            <MaterialIcon name="add" className="text-[16px]" />
            {tx("Create Offline Order")}
          </Link>
        </div>
      </div>

      {/* Phase 4B: Auto Order Transfer Status Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">{tx("Auto Order Transfer:")}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase",
              profile.autoForwardOrders && !profile.autoForwardLocked
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-700",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                profile.autoForwardOrders && !profile.autoForwardLocked
                  ? "bg-emerald-600"
                  : "bg-slate-400",
              )}
            />
            {profile.autoForwardOrders && !profile.autoForwardLocked ? tx("ON") : tx("OFF")}
          </span>
          <span className="text-slate-500">
            {profile.autoForwardLocked
              ? profile.autoForwardLockReason || tx("Locked by admin")
              : profile.autoForwardOrders
                ? tx("New storefront orders go straight to Implesia warehouse.")
                : tx("Review each order and click Confirm & Send below.")}
          </span>
        </div>
        <Link
          href="/dropshipper/settings"
          className="text-xs font-semibold text-[#0b5e56] hover:underline"
        >
          {tx("Change in Shop Settings")}
        </Link>
        {filteredItems.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/dropshipper/orders/print?ids=${encodeURIComponent(
                filteredItems
                  .slice(0, 50)
                  .map((o) => o.id)
                  .join(","),
              )}&kind=invoice&layout=a4`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <MaterialIcon name="print" className="text-[15px]" />
              {tx("Bulk Print Invoices")}
            </Link>
            <Link
              href={`/dropshipper/orders/print?ids=${encodeURIComponent(
                filteredItems
                  .slice(0, 50)
                  .map((o) => o.id)
                  .join(","),
              )}&kind=packing_slip&layout=a4`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <MaterialIcon name="inventory_2" className="text-[15px]" />
              {tx("Bulk Packing Slips")}
            </Link>
          </div>
        ) : null}
      </div>

      {createdBanner ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {tx("Order #")}{createdBanner} {tx("created successfully!")}
        </div>
      ) : null}

      {actionMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {actionMsg}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => {
                setTab(t.value);
                setPage(1);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                tab === t.value
                  ? "bg-[#0b5e56] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70",
              )}
            >
              {tx(t.label)}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQ(search.trim());
            setPage(1);
          }}
          className="flex gap-2"
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx("Search order #, phone, buyer...")}
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none sm:w-52"
          />
          <button
            type="submit"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {tx("Search")}
          </button>
        </form>
      </div>

      {/* Bulk Confirm Bar for Pending Partner Orders */}
      {pendingConfirmable.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-900">
            <input
              type="checkbox"
              checked={
                pendingConfirmable.length > 0 &&
                selectedOrders.length === pendingConfirmable.length
              }
              onChange={toggleSelectAllPending}
              className="h-4 w-4 rounded accent-[#0b5e56]"
            />
            {tx("Select all awaiting confirmation")} ({selectedOrders.length}/
            {pendingConfirmable.length})
          </label>
          <button
            type="button"
            disabled={selectedOrders.length === 0 || bulkBusy}
            onClick={() => void handleBulkConfirm()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-40"
          >
            <MaterialIcon name="done_all" className="text-[15px]" />
            {bulkBusy
              ? tx("Sending...")
              : `${tx("Bulk Confirm & Send")} (${selectedOrders.length})`}
          </button>
        </div>
      ) : null}

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">{tx("Order #")}</th>
                <th className="px-4 py-2.5">{tx("Customer &amp; Fraud Check")}</th>
                <th className="px-4 py-2.5">{tx("Fulfillment")}</th>
                <th className="px-4 py-2.5 text-right">{tx("COD / Profit")}</th>
                <th className="px-4 py-2.5">{tx("Status")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                    {tx("Loading orders...")}
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-500">
                    {tx("No orders match this filter.")}
                  </td>
                </tr>
              ) : (
                filteredItems.map((order) => {
                  const isPendingPartner =
                    order.fulfillmentOwner === "implesia" &&
                    order.partnerFulfillmentStatus === "pending_partner";
                  const isAdminReviewPending = isPendingPartner && Boolean(order.needsAdminReview);
                  const isSelfFulfilled = order.fulfillmentOwner === "partner";
                  const fraud = fraudMap[order.id];
                  const badge = orderStatusBadge(isPendingPartner, order.status, tx);
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-start gap-2">
                          {isPendingPartner ? (
                            <input
                              type="checkbox"
                              disabled={isAdminReviewPending}
                              checked={!isAdminReviewPending && selectedOrders.includes(order.number)}
                              onChange={() => {
                                if (!isAdminReviewPending) toggleOrderSelection(order.number);
                              }}
                              aria-label={`Select ${order.number}`}
                              className="mt-0.5 h-3.5 w-3.5 rounded accent-[#0b5e56] disabled:opacity-40"
                            />
                          ) : null}
                          <div>
                            <p className="font-mono text-xs font-bold text-slate-900">
                              {order.number}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatDhakaDateTime(order.createdAt)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs font-semibold text-slate-800">{order.customerName}</p>
                        <p className="text-[11px] text-slate-500">
                          {order.phone} · {order.district}
                        </p>
                        <div className="mt-1 space-y-1">
                          {isPendingPartner ? (
                            <OrderRiskBadge phone={order.phone} mode="partner" compact />
                          ) : null}
                          {fraud ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                                fraud.riskLevel === "low"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : fraud.riskLevel === "medium"
                                    ? "bg-amber-50 text-amber-800"
                                    : fraud.riskLevel === "high"
                                      ? "bg-rose-50 text-rose-700"
                                      : "bg-slate-100 text-slate-600",
                              )}
                            >
                              {fraud.successRate !== null
                                ? `${fraud.successRate}% success (${fraud.delivered}/${fraud.totalParcels})`
                                : `Risk: ${fraud.riskLevel}`}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={fraudLoading === order.id}
                              onClick={() => void handleCheckFraud(order.id, order.phone)}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-[#0b5e56] hover:text-[#0b5e56]"
                            >
                              <MaterialIcon name="verified_user" className="text-[12px]" />
                              {fraudLoading === order.id ? tx("Checking...") : tx("Fraud Check")}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            isSelfFulfilled
                              ? "bg-amber-50 text-amber-800"
                              : "bg-[#d6f7f5] text-[#0b5e56]",
                          )}
                        >
                          {isSelfFulfilled ? tx("Self-Fulfilled") : tx("Implesia")}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <p className="text-xs font-semibold tabular-nums text-slate-800">
                          {formatTaka(order.customerTotal)}
                        </p>
                        <p className="text-[11px] font-bold tabular-nums text-emerald-700">
                          +{formatTaka(order.profitAmount)}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        {isSelfFulfilled ? (
                          <select
                            aria-label={`Status for ${order.number}`}
                            disabled={busyOrder === order.number}
                            value={order.status}
                            onChange={(e) =>
                              void handleSelfStatusChange(
                                order.number,
                                e.target.value as (typeof SELF_STATUSES)[number],
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold capitalize text-slate-800 focus:border-[#0b5e56] focus:outline-none"
                          >
                            {SELF_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                              badge.className,
                            )}
                          >
                            {badge.label}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {isPendingPartner ? (
                            <button
                              type="button"
                              disabled={busyOrder === order.number || isAdminReviewPending}
                              title={
                                isAdminReviewPending
                                  ? tx("Held pending admin pricing review")
                                  : undefined
                              }
                              onClick={() => void handleSendToImplesia(order.number)}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold shadow-2xs disabled:opacity-60",
                                isAdminReviewPending
                                  ? "border border-amber-300 bg-amber-50 text-amber-800 cursor-not-allowed"
                                  : "bg-[#0b5e56] text-white hover:bg-[#094c45]",
                              )}
                            >
                              <MaterialIcon
                                name={isAdminReviewPending ? "hourglass_top" : "send"}
                                className="text-[13px]"
                              />
                              {isAdminReviewPending
                                ? tx("Admin review pending")
                                : busyOrder === order.number
                                  ? tx("Sending...")
                                  : tx("Confirm & Send to Implesia")}
                            </button>
                          ) : null}
                          {!isSelfFulfilled ? (
                            <button
                              type="button"
                              disabled={modalLoading}
                              onClick={() => void openTracking(order.number)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {tx("Track")}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={modalLoading}
                            onClick={() => void openShareTrackingLink(order.number)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <MaterialIcon name="share" className="text-[13px]" />
                            {tx("Send Tracking Link")}
                          </button>
                          <button
                            type="button"
                            disabled={modalLoading}
                            onClick={() => void openInvoice(order.number)}
                            className="rounded-lg border border-[#2bc0b5]/50 bg-[#d6f7f5]/50 px-2.5 py-1 text-xs font-semibold text-[#0b5e56] hover:bg-[#d6f7f5]"
                          >
                            {tx("Invoice")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {pages > 1 ? (
          <div className="flex items-center justify-center gap-2 border-t border-slate-100 p-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold disabled:opacity-40"
            >
              {tx("Prev")}
            </button>
            <span className="text-xs text-slate-600">
              {tx("Page")} {page} {tx("of")} {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold disabled:opacity-40"
            >
              {tx("Next")}
            </button>
          </div>
        ) : null}
      </div>

      {/* Live Steadfast Tracking Modal */}
      {trackingModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setTrackingModal(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {tx("Live Tracking ·")} {trackingModal.orderNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {tx("Courier:")} {trackingModal.courierName || tx("Not dispatched yet")}
                  {trackingModal.consignmentId ? ` · CID: ${trackingModal.consignmentId}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrackingModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
            {trackingModal.events.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                {tx("No courier tracking events yet. Current order status:")}{" "}
                <span className="font-bold capitalize">{trackingModal.orderStatus}</span>.
              </p>
            ) : (
              <ol className="max-h-64 space-y-2.5 overflow-y-auto text-xs">
                {trackingModal.events.map((ev, idx) => (
                  <li key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                    <p className="font-bold capitalize text-slate-900">{ev.status}</p>
                    {ev.message ? <p className="mt-0.5 text-slate-600">{ev.message}</p> : null}
                    {ev.timestamp ? (
                      <p className="mt-0.5 text-[10px] text-slate-400">{ev.timestamp}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      ) : null}

      {/* White-Label Invoice Preview Modal */}
      {invoiceModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setInvoiceModal(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 text-xs shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                {invoiceModal.whiteLabelLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={invoiceModal.whiteLabelLogoUrl}
                    alt={invoiceModal.whiteLabelShopName || "Shop"}
                    className="h-10 w-10 rounded-lg border border-slate-200 object-contain"
                  />
                ) : null}
                <div>
                  <p className="text-base font-extrabold text-slate-900">
                    {invoiceModal.whiteLabelShopName || tx("Partner Shop")}
                  </p>
                  {invoiceModal.whiteLabelShopPhone ? (
                    <p className="text-[11px] text-slate-500">
                      {tx("Helpline:")} {invoiceModal.whiteLabelShopPhone}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold uppercase text-slate-400">{tx("White-Label Invoice")}</p>
                <p className="font-mono font-bold text-slate-900">{invoiceModal.number}</p>
              </div>
            </div>

            <div className="space-y-0.5 rounded-lg bg-slate-50 p-3">
              <p className="font-bold text-slate-900">{invoiceModal.customerName}</p>
              <p className="text-slate-600">{invoiceModal.phone}</p>
              <p className="text-slate-600">
                {[invoiceModal.address, invoiceModal.area, invoiceModal.district]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>

            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-1">{tx("Item")}</th>
                  <th className="py-1 text-right">{tx("Qty")}</th>
                  <th className="py-1 text-right">{tx("Price")}</th>
                  <th className="py-1 text-right">{tx("Total")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoiceModal.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-1.5 font-medium text-slate-900">{it.title}</td>
                    <td className="py-1.5 text-right tabular-nums">{it.quantity}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatTaka(it.unitPrice)}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums">
                      {formatTaka(it.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto w-56 space-y-1 border-t border-slate-200 pt-2">
              <div className="flex justify-between">
                <span className="text-slate-500">{tx("Subtotal")}</span>
                <span className="tabular-nums">{formatTaka(invoiceModal.customerSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{tx("Delivery")}</span>
                <span className="tabular-nums">{formatTaka(invoiceModal.shipping)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900">
                <span>{tx("COD Total")}</span>
                <span className="tabular-nums">{formatTaka(invoiceModal.customerTotal)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Link
                href={`/dropshipper/orders/print?ids=${encodeURIComponent(invoiceModal.id)}&kind=invoice&layout=a4`}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Print / PDF (A4)")}
              </Link>
              <Link
                href={`/dropshipper/orders/print?ids=${encodeURIComponent(invoiceModal.id)}&kind=invoice&layout=thermal80`}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("80mm Thermal")}
              </Link>
              <Link
                href={`/dropshipper/orders/print?ids=${encodeURIComponent(invoiceModal.id)}&kind=packing_slip&layout=a4`}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Packing Slip")}
              </Link>
              <button
                type="button"
                onClick={() => setInvoiceModal(null)}
                className="rounded-xl bg-[#0b5e56] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#094c45]"
              >
                {tx("Close Preview")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {shareLinkModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShareLinkModal(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {tx("Send Tracking Link")} · #{shareLinkModal.orderNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  {tx("Share this branded tracking link with your customer via WhatsApp or copy the Bangla message.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareLinkModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {tx("Bangla Message")}
              </label>
              <textarea
                readOnly
                rows={4}
                value={shareLinkModal.messageBn}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(shareLinkModal.messageBn);
                  setActionMsg(tx("Tracking message copied to clipboard!"));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <MaterialIcon name="content_copy" className="text-[15px]" />
                {tx("Copy Message")}
              </button>
              <a
                href={shareLinkModal.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MaterialIcon name="chat" className="text-[15px]" />
                {tx("Open WhatsApp")}
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function DropshipperOrdersPage() {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={<div className="p-8 text-center text-sm text-slate-500">{tx("Loading Orders...")}</div>}
    >
      <MyOrdersContent />
    </Suspense>
  );
}
