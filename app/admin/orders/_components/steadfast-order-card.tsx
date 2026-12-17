"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  RotateCcw,
  Truck,
} from "lucide-react";

import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import type { MartOrder } from "@/lib/mart-api/orders";
import { MartApiError } from "@/lib/mart-api/products";
import {
  SteadfastApiError,
  bookOrder,
  createReturnRequest,
  formatReturnStageMeta,
  formatSteadfastStatusMeta,
  getOrderCourierTracking,
  refreshOrderStatus,
  shouldFetchSteadfastTracking,
  type SteadfastShipment,
  type SteadfastTrackingEvent,
} from "@/lib/mart-api/steadfast";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { formatWeight } from "@/lib/weight";

import { adminFieldClass } from "../../_components/admin-ui";
import { useAdminPermissions } from "../../_components/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";

const TONE_CLASSES: Record<"emerald" | "amber" | "rose" | "indigo" | "slate", string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

type Props = {
  order: MartOrder;
  onOrderSynced: (patch: { courierName?: string; trackingNumber?: string; orderStatus?: string }) => void;
};

export function SteadfastOrderCard({ order, onOrderSynced }: Props) {
  const { tx } = useI18n();
  const { canWrite } = useAdminPermissions("orders");
  const [shipment, setShipment] = useState<SteadfastShipment | null>(null);
  const [events, setEvents] = useState<SteadfastTrackingEvent[]>([]);
  const [loading, setLoading] = useState(() => shouldFetchSteadfastTracking(order));
  const [booking, setBooking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [bookNote, setBookNote] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cooldownNote, setCooldownNote] = useState<string | null>(null);
  const [cardNotice, setCardNotice] = useState<string | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  // Return request modal state
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const shouldFetch = shouldFetchSteadfastTracking(order);

  useEffect(() => {
    if (!shouldFetch) {
      return;
    }
    let cancelled = false;
    void getOrderCourierTracking(order.id)
      .then((res) => {
        if (cancelled) return;
        setShipment(res.shipment);
        setEvents(res.trackingEvents);
        setCardError(null);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        // 404 simply means this order has not been booked with Steadfast yet
        if (reason instanceof SteadfastApiError && reason.status === 404) {
          setShipment(null);
          setEvents([]);
        } else {
          setShipment(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [order.id, shouldFetch]);

  async function handleBook() {
    if (booking || !canWrite) return;
    setBooking(true);
    setCardError(null);
    setCardNotice(null);
    try {
      const created = await bookOrder(order.id, {
        note: bookNote.trim() || undefined,
      });
      setShipment(created);
      setEvents(created.trackingEvents);
      setBookNote("");
      setCardNotice(`Booked with Steadfast (CID: ${created.consignmentId ?? created.trackingCode}).`);
      onOrderSynced({
        courierName: "Steadfast",
        trackingNumber: created.trackingCode || created.consignmentId || "",
      });
    } catch (reason) {
      setCardError(reason instanceof MartApiError ? reason.message : "Could not book order on Steadfast.");
    } finally {
      setBooking(false);
    }
  }

  async function handleRefresh() {
    if (refreshing || !canWrite) return;
    setRefreshing(true);
    setCardError(null);
    setCooldownNote(null);
    try {
      const res = await refreshOrderStatus(order.id);
      setShipment(res.shipment);
      setEvents(res.trackingEvents);
      if (res.cooldownCached) {
        setCooldownNote("Showing recent status (60s cooldown active between live Steadfast checks).");
      } else {
        setCardNotice("Steadfast status refreshed.");
      }
      if (res.orderStatus && res.orderStatus !== order.status) {
        onOrderSynced({ orderStatus: res.orderStatus });
      }
    } catch (reason) {
      setCardError(reason instanceof MartApiError ? reason.message : "Could not refresh Steadfast status.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleReturnSubmit() {
    if (submittingReturn || !shipment || !canWrite) return;
    setSubmittingReturn(true);
    setCardError(null);
    try {
      await createReturnRequest({
        orderId: order.id,
        consignmentId: shipment.consignmentId ?? undefined,
        invoice: shipment.invoice,
        trackingCode: shipment.trackingCode || undefined,
        reason: returnReason.trim(),
      });
      setReturnOpen(false);
      setReturnReason("");
      setCardNotice("Steadfast return request submitted.");
    } catch (reason) {
      setCardError(reason instanceof MartApiError ? reason.message : "Could not create return request.");
    } finally {
      setSubmittingReturn(false);
    }
  }

  async function copyTracking(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  const canBook =
    canWrite &&
    order.status !== "cancelled" &&
    order.status !== "returned";

  const statusMeta = shipment ? formatSteadfastStatusMeta(shipment.deliveryStatus) : null;
  const returnMeta = shipment
    ? formatReturnStageMeta(shipment.returnStatus, shipment.isReturnReceived)
    : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-[#0b3d39]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">{tx("Steadfast Courier")}</h2>
        </div>
        {shipment ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
            {tx("Booked")}
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {tx("Not Booked")}
          </span>
        )}
      </div>

      {cardNotice ? (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {cardNotice}
        </p>
      ) : null}
      {cooldownNote ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          {cooldownNote}
        </p>
      ) : null}
      {cardError ? (
        <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {cardError}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b3d39]" />
          {tx("Checking Steadfast shipment…")}
        </div>
      ) : !shipment ? (
        <div className="mt-3 space-y-3">
          <div className="space-y-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-600">{tx("COD Amount to Collect")}</span>
              <span className="font-bold tabular-nums text-slate-900">{formatTaka(order.dueAmount)}</span>
            </div>
            {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
              <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                <span className="font-medium text-slate-600">{tx("Parcel Weight")}</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatWeight(order.totalWeightGrams)}
                </span>
              </div>
            ) : null}
          </div>
          {canBook ? (
            <>
              <input
                value={bookNote}
                onChange={(e) => setBookNote(e.target.value)}
                placeholder={tx("Optional courier note for rider...")}
                maxLength={480}
                className={cn(adminFieldClass, "h-8 text-xs")}
              />
              <button
                type="button"
                disabled={booking}
                onClick={() => void handleBook()}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#0b3d39] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09322f] disabled:opacity-50"
              >
                <Truck className="h-3.5 w-3.5" />
                {booking ? tx("Booking on Steadfast…") : tx("Book on Steadfast")}
              </button>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              {order.status === "cancelled" || order.status === "returned"
                ? `Cannot book a ${order.status} order.`
                : tx("Write access on Orders is required to book shipments.")}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {/* Status + Return Stage Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {statusMeta ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                  TONE_CLASSES[statusMeta.tone],
                )}
              >
                {statusMeta.isPendingApproval ? (
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                ) : null}
                {statusMeta.label}
              </span>
            ) : null}
            {returnMeta ? (
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                  TONE_CLASSES[returnMeta.tone],
                )}
              >
                {returnMeta.label}
              </span>
            ) : null}
          </div>

          {/* Consignment ID & Copyable Tracking Code */}
          <dl className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="font-medium text-slate-500">{tx("Consignment ID")}</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {shipment.consignmentId || "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-medium text-slate-500">{tx("Tracking Code")}</dt>
              <dd className="flex items-center gap-1.5">
                <span className="font-mono font-semibold text-slate-900">
                  {shipment.trackingCode || "—"}
                </span>
                {shipment.trackingCode ? (
                  <button
                    type="button"
                    onClick={() => void copyTracking(shipment.trackingCode)}
                    className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:text-slate-900"
                    title={tx("Copy tracking code")}
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copied ? tx("Copied") : tx("Copy")}
                  </button>
                ) : null}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-medium text-slate-500">{tx("Booked COD")}</dt>
              <dd className="font-semibold tabular-nums text-slate-900">
                {formatTaka(shipment.codAmount)}
              </dd>
            </div>
            {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="font-medium text-slate-500">{tx("Parcel Weight")}</dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {formatWeight(order.totalWeightGrams)}
                </dd>
              </div>
            ) : null}
            {shipment.lastSyncedAt ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="font-medium text-slate-500">{tx("Last Synced")}</dt>
                <dd className="text-[11px] text-slate-600">
                  {formatDhakaDateTime(shipment.lastSyncedAt)}
                </dd>
              </div>
            ) : null}
          </dl>

          {/* Actions */}
          {canWrite ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleRefresh()}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
                {refreshing ? tx("Refreshing…") : tx("Refresh Status")}
              </button>
              <button
                type="button"
                onClick={() => setReturnOpen(true)}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {tx("Request Return")}
              </button>
            </div>
          ) : null}

          {/* Collapsible Steadfast Tracking Timeline */}
          <div className="border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => setTimelineOpen((open) => !open)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              <span>{tx("Steadfast Tracking Timeline (")}{events.length})</span>
              {timelineOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {timelineOpen ? (
              events.length === 0 ? (
                <p className="mt-2 text-xs italic text-slate-500">
                  {tx("No courier scan events recorded yet. Click Refresh Status to check live.")}
                </p>
              ) : (
                <ol className="mt-2.5 space-y-2 border-l-2 border-slate-200 pl-3">
                  {events.map((ev, idx) => (
                    <li key={`${ev.timestamp ?? "ev"}-${idx}`} className="text-xs">
                      <p className="font-semibold text-slate-800">
                        {ev.message || ev.status || tx("Courier update")}
                      </p>
                      {ev.timestamp ? (
                        <p className="text-[11px] text-slate-500">{ev.timestamp}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )
            ) : null}
          </div>
        </div>
      )}

      {/* Request Return Modal */}
      {returnOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tx("Request Steadfast Return")}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">{tx("Request Steadfast Return")}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {tx("Submit a return request for order #")}{order.number} {tx("(CID:")} {shipment?.consignmentId || "—"}).
            </p>
            <label className="mt-3 block text-xs font-semibold text-slate-700">
              {tx("Reason (optional)")}
              <textarea
                rows={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder={tx("e.g. Customer unreachable after 3 attempts")}
                className={cn(adminFieldClass, "mt-1.5 h-auto py-2 text-xs")}
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={submittingReturn}
                onClick={() => void handleReturnSubmit()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {submittingReturn ? tx("Submitting…") : tx("Submit Return Request")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
