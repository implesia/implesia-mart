"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Package,
  Printer,
  Truck,
  X,
} from "lucide-react";

import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { listReadyToPack } from "@/lib/mart-api/orders-desk";
import type { MartOrder } from "@/lib/mart-api/orders";
import { MartApiError } from "@/lib/mart-api/products";
import {
  bulkBookOrders,
  createPickupRequest,
  type BulkBookResult,
} from "@/lib/mart-api/steadfast";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { formatWeight } from "@/lib/weight";

import { AdminNotice, AdminPageHeader, adminFieldClass } from "../../_components/admin-ui";
import { useAdminPermissions } from "../../_components/use-admin-permissions";
import { OriginBadge } from "./order-badges";
import { useI18n } from "@/lib/i18n/provider";

function isSteadfastBooked(order: MartOrder, localCids: Record<string, string>): boolean {
  if (localCids[order.id]) return true;
  return (
    order.courierName.trim().toLowerCase().includes("steadfast") &&
    order.trackingNumber.trim().length > 0
  );
}

function bookedPillLabel(order: MartOrder, localCids: Record<string, string>): string {
  const cid = localCids[order.id];
  const trk = order.trackingNumber.trim();
  if (cid && trk && cid !== trk) return `Booked (${cid} / ${trk})`;
  if (cid) return `Booked (CID ${cid})`;
  if (trk) return `Booked (${trk})`;
  return "Booked";
}

function formatFieldErrors(errors: Record<string, unknown>): string[] {
  const lines: string[] = [];
  for (const [field, val] of Object.entries(errors)) {
    if (Array.isArray(val)) {
      const joined = val.map((v) => String(v)).join(", ");
      if (joined) lines.push(`${field}: ${joined}`);
    } else if (val !== null && val !== undefined && String(val).trim()) {
      lines.push(`${field}: ${String(val)}`);
    }
  }
  return lines;
}

export function ReadyToPack() {
  const { tx } = useI18n();
  const { canWrite } = useAdminPermissions("orders");
  const [items, setItems] = useState<MartOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [kind, setKind] = useState("both");
  const [loading, setLoading] = useState(true);

  // Steadfast bulk booking state
  const [bookingBulk, setBookingBulk] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkBookResult | null>(null);
  const [bookedCids, setBookedCids] = useState<Record<string, string>>({});

  // Rider pickup modal state
  const [pickupOpen, setPickupOpen] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupNote, setPickupNote] = useState("");
  const [submittingPickup, setSubmittingPickup] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void listReadyToPack({ page: 1, pageSize: 50, status: "confirmed" })
      .then((next) => {
        if (!cancelled) {
          setItems(next.items);
          setTotal(next.total);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(
            reason instanceof MartApiError
              ? reason.message
              : "Could not load orders ready to pack.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ids = items.map((order) => order.id);
  const allSelected = ids.length > 0 && ids.every((id) => selected.includes(id));

  async function handleBulkBook() {
    if (bookingBulk || selected.length === 0 || !canWrite) return;
    setBookingBulk(true);
    setError(null);
    setNotice(null);
    try {
      const result = await bulkBookOrders({ orderIds: selected });
      setBulkResult(result);

      const newCids: Record<string, string> = {};
      const trackingByOrderId = new Map<string, string>();
      for (const row of result.results) {
        if (row.status === "booked" && row.shipment) {
          if (row.shipment.consignmentId) {
            newCids[row.orderId] = row.shipment.consignmentId;
          }
          if (row.shipment.trackingCode || row.shipment.consignmentId) {
            trackingByOrderId.set(
              row.orderId,
              row.shipment.trackingCode || row.shipment.consignmentId || "",
            );
          }
        }
      }
      if (Object.keys(newCids).length > 0) {
        setBookedCids((prev) => ({ ...prev, ...newCids }));
      }
      if (trackingByOrderId.size > 0) {
        setItems((prev) =>
          prev.map((ord) => {
            const trk = trackingByOrderId.get(ord.id);
            if (!trk) return ord;
            return { ...ord, courierName: "Steadfast", trackingNumber: trk };
          }),
        );
      }
      if (result.booked > 0) {
        setNotice(
          `Booked ${result.booked} of ${result.requested} order(s) on Steadfast${
            result.failed > 0 ? ` (${result.failed} failed)` : ""
          }.`,
        );
      }
    } catch (reason) {
      setError(
        reason instanceof MartApiError
          ? reason.message
          : "Bulk booking on Steadfast failed.",
      );
    } finally {
      setBookingBulk(false);
    }
  }

  async function handlePickupSubmit() {
    if (submittingPickup || !canWrite) return;
    setSubmittingPickup(true);
    setError(null);
    try {
      await createPickupRequest({
        address: pickupAddress.trim() || undefined,
        phone: pickupPhone.trim() || undefined,
        note: pickupNote.trim() || undefined,
      });
      setPickupOpen(false);
      setPickupAddress("");
      setPickupPhone("");
      setPickupNote("");
      setNotice("Steadfast rider pickup request submitted.");
    } catch (reason) {
      setError(
        reason instanceof MartApiError
          ? reason.message
          : "Could not submit rider pickup request.",
      );
    } finally {
      setSubmittingPickup(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4 pb-10">
      <AdminPageHeader
        title={tx("Ready to Pack")}
        description={tx("Confirmed orders. Book parcels on Steadfast, print invoices or 4×6 labels, and request rider pickup.")}
        action={
          canWrite ? (
            <button
              type="button"
              onClick={() => setPickupOpen(true)}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <Truck className="h-4 w-4 text-[#0b3d39]" />
              {tx("Request Rider Pickup")}
            </button>
          ) : undefined
        }
      />

      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <div
          className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
          aria-busy="true"
        >
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-6 py-20 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400 ring-1 ring-inset ring-slate-100">
            <Package className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">{tx("Nothing to pack")}</h2>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">
            {tx("Confirm an order and it will wait here for you to book on Steadfast or print the invoice and label.")}
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? [] : ids)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              {tx("Select all")} {total > items.length ? `(${items.length} of ${total} visible)` : ""}
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {canWrite ? (
                <button
                  type="button"
                  disabled={selected.length === 0 || bookingBulk}
                  onClick={() => void handleBulkBook()}
                  className={cn(
                    "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold shadow-sm transition-all",
                    selected.length > 0 && !bookingBulk
                      ? "bg-[#0b3d39] text-white hover:bg-[#09322f]"
                      : "cursor-not-allowed bg-slate-200 text-slate-500",
                  )}
                >
                  <Truck className="h-4 w-4" />
                  {bookingBulk
                    ? tx("Booking…")
                    : `Book on Steadfast${selected.length > 0 ? ` (${selected.length})` : ""}`}
                </button>
              ) : null}

              <div className="relative">
                <select
                  aria-label={tx("What to print")}
                  value={kind}
                  onChange={(event) => setKind(event.target.value)}
                  className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-sm font-medium text-slate-700 shadow-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:w-auto"
                >
                  <option value="invoice">{tx("Invoice Only")}</option>
                  <option value="label">{tx("Shipping Label Only")}</option>
                  <option value="both">{tx("Invoice & Label")}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>

              <Link
                href={
                  selected.length
                    ? `/admin/orders/print?ids=${selected.join(",")}&kind=${kind}`
                    : "/admin/orders/ready-to-pack"
                }
                aria-disabled={selected.length === 0}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white shadow-sm transition-all",
                  selected.length
                    ? "bg-slate-900 hover:bg-slate-800"
                    : "pointer-events-none bg-slate-300 text-slate-500",
                )}
              >
                <Printer className="h-4 w-4" />
                {tx("Print")} {selected.length > 0 ? `(${selected.length})` : ""}
              </Link>
            </div>
          </div>

          {/* Responsive Table */}
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-12 px-4 py-3 font-semibold">#</th>
                  <th className="w-12 px-4 py-3 font-semibold">
                    <input
                      type="checkbox"
                      aria-label={tx("Select all orders ready to pack")}
                      checked={items.length > 0 && selected.length === items.length}
                      onChange={() =>
                        setSelected(
                          items.length > 0 && selected.length === items.length
                            ? []
                            : items.map((o) => o.id),
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                  <th className="px-4 py-3 font-semibold">{tx("Order Details")}</th>
                  <th className="px-4 py-3 font-semibold">{tx("Courier")}</th>
                  <th className="px-4 py-3 font-semibold">{tx("Customer")}</th>
                  <th className="px-4 py-3 font-semibold">{tx("Items")}</th>
                  <th className="px-4 py-3 text-right font-semibold">{tx("Total")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((order, index) => {
                  const isSelected = selected.includes(order.id);
                  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  const booked = isSteadfastBooked(order, bookedCids);

                  return (
                    <tr
                      key={order.id}
                      className={cn(
                        "group transition-colors hover:bg-slate-50/80",
                        isSelected && "bg-indigo-50/30",
                      )}
                    >
                      <td className="px-4 py-3 text-xs font-medium tabular-nums text-slate-400">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          aria-label={`Select ${order.number}`}
                          onChange={(event) =>
                            setSelected((current) =>
                              event.target.checked
                                ? [...current, order.id]
                                : current.filter((id) => id !== order.id),
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="text-sm font-semibold text-slate-900 transition-colors hover:text-indigo-600"
                        >
                          {order.number}
                        </Link>
                        <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                          {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                        </span>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <OriginBadge origin={order.origin} />
                          {order.dropshipperId ? (
                            <span className="inline-flex items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200/80">
                              {tx("Dropship ·")} {order.whiteLabelShopName || tx("Partner")}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {booked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span className="font-mono">{bookedPillLabel(order, bookedCids)}</span>
                          </span>
                        ) : order.courierName ? (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                            {order.courierName}
                            {order.trackingNumber ? ` · ${order.trackingNumber}` : ""}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">{tx("Not booked")}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="block text-sm font-medium text-slate-800">
                          {order.customerName}
                        </span>
                        <span className="block text-[11px] font-medium text-slate-500">
                          {order.phone}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200/60">
                            {totalItems} {totalItems === 1 ? "item" : "items"}
                          </span>
                          {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                            <span className="text-[11px] font-medium tabular-nums text-slate-500">
                              {tx("Parcel Weight:")} {formatWeight(order.totalWeightGrams)}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-semibold tabular-nums text-slate-900">
                          {formatTaka(order.total)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Bulk Booking Results Modal */}
      {bulkResult ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tx("Steadfast Bulk Booking Results")}
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {tx("Steadfast Bulk Booking Results")}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {tx("Requested")} {bulkResult.requested} {tx("· Booked")}{" "}
                  <span className="font-semibold text-emerald-700">{bulkResult.booked}</span> {tx("· Skipped")}{" "}
                  <span className="font-semibold text-slate-700">{bulkResult.skipped}</span> {tx("· Failed")}{" "}
                  <span className="font-semibold text-rose-700">{bulkResult.failed}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkResult(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={tx("Close results")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {bulkResult.results.map((row) => {
                  const fieldErrors = formatFieldErrors(row.errors);
                  return (
                    <li key={row.orderId} className="p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {row.orderNumber ?? row.orderId}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset",
                            row.status === "booked"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : row.status === "skipped"
                                ? "bg-slate-100 text-slate-700 ring-slate-200"
                                : "bg-rose-50 text-rose-700 ring-rose-200",
                          )}
                        >
                          {row.status}
                        </span>
                      </div>
                      {row.status === "booked" && row.shipment ? (
                        <p className="mt-1 font-mono text-[11px] text-emerald-800">
                          {tx("CID:")} {row.shipment.consignmentId ?? "—"} {tx("· Tracking:")}{" "}
                          {row.shipment.trackingCode || "—"}
                        </p>
                      ) : (
                        <p className="mt-1 text-slate-600">{row.message}</p>
                      )}
                      {fieldErrors.length > 0 ? (
                        <div className="mt-1.5 rounded-lg border border-rose-200 bg-rose-50/70 p-2 text-[11px] text-rose-800">
                          {fieldErrors.map((line) => (
                            <p key={line} className="flex items-start gap-1.5">
                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                              <span>{line}</span>
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="flex justify-end border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => setBulkResult(null)}
                className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {tx("Done")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Rider Pickup Modal */}
      {pickupOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tx("Request Steadfast Rider Pickup")}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{tx("Request Rider Pickup")}</h3>
              <button
                type="button"
                onClick={() => setPickupOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={tx("Close pickup modal")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {tx("Leave address or phone blank to use your configured warehouse pickup defaults.")}
            </p>
            <div className="mt-3 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                {tx("Pickup Address (optional)")}
                <input
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder={tx("Default warehouse address")}
                  className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {tx("Contact Phone (optional)")}
                <input
                  value={pickupPhone}
                  onChange={(e) => setPickupPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {tx("Pickup Note (optional)")}
                <textarea
                  rows={2}
                  value={pickupNote}
                  onChange={(e) => setPickupNote(e.target.value)}
                  placeholder={tx("e.g. 15 packed parcels ready at dispatch desk")}
                  className={cn(adminFieldClass, "mt-1 h-auto py-2 text-xs")}
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPickupOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={submittingPickup}
                onClick={() => void handlePickupSubmit()}
                className="h-9 rounded-lg bg-[#0b3d39] px-4 text-xs font-semibold text-white hover:bg-[#09322f] disabled:opacity-50"
              >
                {submittingPickup ? tx("Submitting…") : tx("Send Pickup Request")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
