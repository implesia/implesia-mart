"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Copy,
  ExternalLink,
  Package,
  PackageCheck,
  Phone,
  Printer,
  Scale,
  Search,
  Store,
  Truck,
  X,
} from "lucide-react";

import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { bulkOrderStatus, listReadyToPack, patchDeskOrder } from "@/lib/mart-api/orders-desk";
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

import {
  AdminNotice,
  AdminPageHeader,
  PaymentBadge,
  adminFieldClass,
} from "../../_components/admin-ui";
import { useAdminPermissions } from "../../_components/use-admin-permissions";
import {
  buildAdminPrintHref,
  resolveOrderItemProductHref,
} from "@/lib/admin/order-item-link";
import type { InvoiceLayout, LabelLayout, PrintKind } from "@/lib/admin/orders-desk";
import { CallStatusBadge, OriginBadge, PaymentStatusBadge } from "./order-badges";
import { OrderItemThumbnail, OrderItemTitleLink } from "./order-item-chip";
import { useI18n } from "@/lib/i18n/provider";

type PackFilter = "all" | "unbooked" | "booked" | "unprinted" | "dropship";

function isSteadfastBooked(order: MartOrder, localCids: Record<string, string>): boolean {
  if (localCids[order.id]) return true;
  return (
    order.courierName.trim().toLowerCase().includes("steadfast") &&
    order.trackingNumber.trim().length > 0
  );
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

function riskPillClass(level: "low" | "medium" | "high" | "unknown") {
  if (level === "low") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (level === "medium") return "bg-amber-50 text-amber-800 ring-amber-200";
  if (level === "high") return "bg-rose-50 text-rose-700 ring-rose-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

export function ReadyToPack() {
  const { tx } = useI18n();
  const { canWrite } = useAdminPermissions("orders");

  const [items, setItems] = useState<MartOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [kind, setKind] = useState<PrintKind>("both");
  const [invoiceLayout, setInvoiceLayout] = useState<InvoiceLayout>("a4");
  const [labelLayout, setLabelLayout] = useState<LabelLayout>("label2x3");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PackFilter>("all");
  const [pickListOpen, setPickListOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [packingBusy, setPackingBusy] = useState<string | null>(null);
  const [bulkPacking, setBulkPacking] = useState(false);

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

  // Derived warehouse metrics across loaded queue
  const summary = useMemo(() => {
    let totalUnits = 0;
    let totalWeightGrams = 0;
    let totalCodDue = 0;
    let bookedCount = 0;
    let unprintedCount = 0;
    let dropshipCount = 0;

    for (const order of items) {
      totalUnits += order.items.reduce((sum, it) => sum + it.quantity, 0);
      totalWeightGrams += order.totalWeightGrams ?? 0;
      totalCodDue += order.dueAmount;
      if (isSteadfastBooked(order, bookedCids)) bookedCount += 1;
      if (!order.printedAt) unprintedCount += 1;
      if (order.dropshipperId || order.channel === "dropship") dropshipCount += 1;
    }

    return {
      totalUnits,
      totalWeightGrams,
      totalCodDue,
      bookedCount,
      unbookedCount: items.length - bookedCount,
      unprintedCount,
      dropshipCount,
    };
  }, [items, bookedCids]);

  // Filtered queue rows
  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((order) => {
      const booked = isSteadfastBooked(order, bookedCids);
      if (filter === "unbooked" && booked) return false;
      if (filter === "booked" && !booked) return false;
      if (filter === "unprinted" && Boolean(order.printedAt)) return false;
      if (filter === "dropship" && !(order.dropshipperId || order.channel === "dropship")) {
        return false;
      }
      if (!q) return true;
      const itemText = order.items.map((it) => `${it.title} ${it.sku}`).join(" ");
      const hay = [
        order.number,
        order.customerName,
        order.phone,
        order.district,
        order.area,
        order.trackingNumber,
        order.whiteLabelShopName,
        itemText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, bookedCids, filter, search]);

  // Aggregated warehouse pick-list by SKU + variant
  const pickList = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        sku: string;
        title: string;
        slug: string;
        productId: string | null;
        imageSrc: string;
        variantLabel: string;
        swatch: string;
        qty: number;
        orderCount: number;
        totalWeightGrams: number;
      }
    >();
    const source = selected.length > 0 ? items.filter((o) => selected.includes(o.id)) : visibleItems;
    for (const order of source) {
      for (const item of order.items) {
        const variantLabel = item.selection.map((s) => s.label).filter(Boolean).join(" / ");
        const swatch = item.selection.find((s) => s.swatch)?.swatch ?? "";
        const key = `${item.sku || item.productId || item.title}::${variantLabel}`;
        const existing = map.get(key);
        const weight = (item.unitWeightGrams ?? 0) * item.quantity;
        if (existing) {
          existing.qty += item.quantity;
          existing.orderCount += 1;
          existing.totalWeightGrams += weight;
          if (!existing.imageSrc && item.imageSrc) existing.imageSrc = item.imageSrc;
          if (!existing.slug && item.slug) existing.slug = item.slug;
        } else {
          map.set(key, {
            key,
            sku: item.sku || "—",
            title: item.title,
            slug: item.slug,
            productId: item.productId,
            imageSrc: item.imageSrc,
            variantLabel,
            swatch,
            qty: item.quantity,
            orderCount: 1,
            totalWeightGrams: weight,
          });
        }
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty);
  }, [items, visibleItems, selected]);

  const visibleIds = visibleItems.map((order) => order.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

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
        reason instanceof MartApiError ? reason.message : "Bulk booking on Steadfast failed.",
      );
    } finally {
      setBookingBulk(false);
    }
  }

  async function handleMarkSinglePacked(order: MartOrder) {
    if (packingBusy || !canWrite) return;
    setPackingBusy(order.id);
    setError(null);
    try {
      await patchDeskOrder(order.id, { status: "packed" });
      setItems((prev) => prev.filter((item) => item.id !== order.id));
      setTotal((prev) => Math.max(0, prev - 1));
      setSelected((prev) => prev.filter((id) => id !== order.id));
      setNotice(`${order.number} marked as packed.`);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not mark order as packed.");
    } finally {
      setPackingBusy(null);
    }
  }

  async function handleBulkMarkPacked() {
    if (bulkPacking || selected.length === 0 || !canWrite) return;
    setBulkPacking(true);
    setError(null);
    setNotice(null);
    try {
      const results = await bulkOrderStatus("packed", selected);
      const succeeded = new Set(results.filter((r) => r.ok).map((r) => r.id));
      const failed = results.filter((r) => !r.ok);
      if (succeeded.size > 0) {
        setItems((prev) => prev.filter((ord) => !succeeded.has(ord.id)));
        setTotal((prev) => Math.max(0, prev - succeeded.size));
        setSelected((prev) => prev.filter((id) => !succeeded.has(id)));
        setNotice(`Marked ${succeeded.size} order(s) as packed.`);
      }
      if (failed.length > 0) {
        setError(failed.map((r) => r.error).filter(Boolean).join(" "));
      }
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not mark selected orders packed.",
      );
    } finally {
      setBulkPacking(false);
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
        reason instanceof MartApiError ? reason.message : "Could not submit rider pickup request.",
      );
    } finally {
      setSubmittingPickup(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4 pb-10">
      <AdminPageHeader
        title={tx("Ready to Pack")}
        description={tx(
          "Warehouse dispatch queue. Pick items by SKU, book parcels on Steadfast, print horizontal A4/A5 invoices or 2×3/3×3 labels, and mark packed.",
        )}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 ? (
              <button
                type="button"
                onClick={() => setPickListOpen((open) => !open)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition sm:text-sm",
                  pickListOpen
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                <ClipboardList className="h-4 w-4" />
                {tx("Pick List")} ({pickList.length})
                {pickListOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            ) : null}
            {canWrite ? (
              <button
                type="button"
                onClick={() => setPickupOpen(true)}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 sm:text-sm"
              >
                <Truck className="h-4 w-4 text-[#0b3d39]" />
                {tx("Request Rider Pickup")}
              </button>
            ) : null}
          </div>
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

      {/* Warehouse Packing KPI Strip */}
      {!loading && items.length > 0 ? (
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <PackMetric
            label={tx("Orders to Pack")}
            value={String(total)}
            sub={`${summary.totalUnits} ${tx("total units")}`}
          />
          <PackMetric
            label={tx("Total Weight")}
            value={summary.totalWeightGrams > 0 ? formatWeight(summary.totalWeightGrams) : "—"}
            sub={tx("Combined parcel weight")}
          />
          <PackMetric
            label={tx("Needs Booking")}
            value={String(summary.unbookedCount)}
            sub={`${summary.bookedCount} ${tx("already booked")}`}
            tone={summary.unbookedCount > 0 ? "amber" : "emerald"}
          />
          <PackMetric
            label={tx("Not Printed")}
            value={String(summary.unprintedCount)}
            sub={`${items.length - summary.unprintedCount} ${tx("printed slips")}`}
            tone={summary.unprintedCount > 0 ? "indigo" : "emerald"}
          />
          <PackMetric
            label={tx("Total COD Due")}
            value={formatTaka(summary.totalCodDue)}
            sub={
              summary.dropshipCount > 0
                ? `${summary.dropshipCount} ${tx("white-label dropship")}`
                : tx("Direct Implesia parcels")
            }
          />
        </section>
      ) : null}

      {/* Collapsible SKU Warehouse Pick-List */}
      {pickListOpen && pickList.length > 0 ? (
        <section className="overflow-hidden rounded-xl border border-indigo-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/50 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {tx("Warehouse Pick List")}{" "}
                <span className="text-xs font-medium text-indigo-700">
                  ({selected.length > 0 ? `${selected.length} ${tx("selected orders")}` : `${visibleItems.length} ${tx("visible orders")}`})
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">
                {tx("Pick total units per SKU & variant from shelf before packing individual boxes.")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPickListOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{tx("SKU")}</th>
                  <th className="px-4 py-2.5 font-semibold">{tx("Product & Variant")}</th>
                  <th className="px-4 py-2.5 text-center font-semibold">{tx("Orders")}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">{tx("Weight")}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">{tx("Pick Qty")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pickList.map((row) => {
                  const itemHref = resolveOrderItemProductHref(row);
                  return (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">
                        {row.sku}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <OrderItemThumbnail
                            imageSrc={row.imageSrc}
                            title={row.title}
                            href={itemHref}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <OrderItemTitleLink item={row} className="text-xs" />
                            {row.variantLabel ? (
                              <span className="ml-2 inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                                {row.swatch ? (
                                  <span
                                    className="size-2.5 rounded-full border border-slate-300"
                                    style={{ backgroundColor: row.swatch }}
                                  />
                                ) : null}
                                {row.variantLabel}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums text-slate-600">
                        {row.orderCount}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                        {row.totalWeightGrams > 0 ? formatWeight(row.totalWeightGrams) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="inline-flex rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                          ×{row.qty}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {loading ? (
        <div
          className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
          aria-busy="true"
        >
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-teal-700" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-6 py-20 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400 ring-1 ring-inset ring-slate-100">
            <Package className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">{tx("Nothing to pack")}</h2>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">
            {tx(
              "Confirm an order and it will wait here for you to book on Steadfast or print the invoice and label.",
            )}
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          {/* Search + Filter Chips */}
          <div className="flex flex-col gap-3 border-b border-slate-100 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tx("Filter queue by order #, phone, SKU, district...")}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 sm:text-sm"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: "all", label: tx("All"), count: items.length },
                    { id: "unbooked", label: tx("Needs Booking"), count: summary.unbookedCount },
                    { id: "booked", label: tx("Booked"), count: summary.bookedCount },
                    { id: "unprinted", label: tx("Not Printed"), count: summary.unprintedCount },
                    ...(summary.dropshipCount > 0
                      ? [
                          {
                            id: "dropship" as const,
                            label: tx("Dropship"),
                            count: summary.dropshipCount,
                          },
                        ]
                      : []),
                  ] as const
                ).map((chip) => {
                  const active = filter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setFilter(chip.id)}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition",
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                      )}
                    >
                      <span>{chip.label}</span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                          active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {chip.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bulk Ops Toolbar */}
            <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-800">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={() => setSelected(allVisibleSelected ? [] : visibleIds)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    {tx("Select all")} ({visibleItems.length}
                    {total > items.length ? ` of ${total}` : ""})
                  </span>
                </label>
                {summary.unbookedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSelected(
                        visibleItems
                          .filter((o) => !isSteadfastBooked(o, bookedCids))
                          .map((o) => o.id),
                      )
                    }
                    className="font-semibold text-amber-700 hover:underline"
                  >
                    {tx("Select unbooked")} ({summary.unbookedCount})
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canWrite ? (
                  <>
                    <button
                      type="button"
                      disabled={selected.length === 0 || bookingBulk}
                      onClick={() => void handleBulkBook()}
                      className={cn(
                        "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold shadow-xs transition sm:text-sm",
                        selected.length > 0 && !bookingBulk
                          ? "bg-[#0b3d39] text-white hover:bg-[#09322f]"
                          : "cursor-not-allowed bg-slate-200 text-slate-500",
                      )}
                    >
                      <Truck className="h-4 w-4" />
                      {bookingBulk
                        ? tx("Booking…")
                        : `${tx("Book Steadfast")}${selected.length > 0 ? ` (${selected.length})` : ""}`}
                    </button>

                    <button
                      type="button"
                      disabled={selected.length === 0 || bulkPacking}
                      onClick={() => void handleBulkMarkPacked()}
                      className={cn(
                        "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition sm:text-sm",
                        selected.length > 0 && !bulkPacking
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400",
                      )}
                    >
                      <PackageCheck className="h-4 w-4" />
                      {bulkPacking
                        ? tx("Packing…")
                        : `${tx("Mark Packed")}${selected.length > 0 ? ` (${selected.length})` : ""}`}
                    </button>
                  </>
                ) : null}

                <div className="relative">
                  <select
                    aria-label={tx("What to print")}
                    value={kind}
                    onChange={(event) => setKind(event.target.value as PrintKind)}
                    className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-xs outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:text-sm"
                  >
                    <option value="invoice">{tx("Invoice Only")}</option>
                    <option value="label">{tx("Shipping Label Only")}</option>
                    <option value="both">{tx("Invoice & Label")}</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                </div>

                {kind !== "label" ? (
                  <div className="relative">
                    <select
                      aria-label={tx("Invoice size")}
                      value={invoiceLayout}
                      onChange={(event) => setInvoiceLayout(event.target.value as InvoiceLayout)}
                      className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-xs outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:text-sm"
                    >
                      <option value="a4">{tx("A4 Horizontal")}</option>
                      <option value="a5">{tx("A5 Horizontal")}</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                ) : null}

                {kind !== "invoice" ? (
                  <div className="relative">
                    <select
                      aria-label={tx("Label size")}
                      value={labelLayout}
                      onChange={(event) => setLabelLayout(event.target.value as LabelLayout)}
                      className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-xs outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:text-sm"
                    >
                      <option value="label2x3">{tx("Label 2×3 in")}</option>
                      <option value="label3x3">{tx("Label 3×3 in")}</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                ) : null}

                <Link
                  href={buildAdminPrintHref({
                    ids: selected,
                    kind,
                    invoiceLayout,
                    labelLayout,
                  })}
                  aria-disabled={selected.length === 0}
                  className={cn(
                    "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white shadow-xs transition sm:text-sm",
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
          </div>

          {/* Mobile Responsive Cards (<md) */}
          <div className="divide-y divide-slate-100 md:hidden">
            {visibleItems.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">
                {tx("No orders match the current filter.")}
              </p>
            ) : (
              visibleItems.map((order, index) => {
                const isSelected = selected.includes(order.id);
                const booked = isSteadfastBooked(order, bookedCids);
                const trk = order.trackingNumber.trim();
                const rowPrintHref = buildAdminPrintHref({
                  ids: [order.id],
                  kind,
                  invoiceLayout,
                  labelLayout,
                });

                return (
                  <div
                    key={order.id}
                    className={cn(
                      "space-y-2.5 p-3.5 text-xs",
                      isSelected ? "bg-indigo-50/40" : "bg-white",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2">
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
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] tabular-nums text-slate-400">
                              #{index + 1}
                            </span>
                            <Link
                              href={`/admin/orders/${order.id}`}
                              className="font-mono text-xs font-bold text-slate-900 hover:text-indigo-600"
                            >
                              {order.number}
                            </Link>
                          </div>
                          <p className="text-[11px] tabular-nums text-slate-500">
                            {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block text-[10px] font-semibold uppercase text-slate-400">
                          {tx("COD Due")}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-slate-900">
                          {formatTaka(order.dueAmount)}
                        </span>
                      </div>
                    </div>

                    {/* Items with Thumbnails + Clickable Links */}
                    <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2">
                      {order.items.map((item) => {
                        const itemHref = resolveOrderItemProductHref(item);
                        return (
                          <div key={item.id} className="flex items-start gap-2">
                            <OrderItemThumbnail
                              imageSrc={item.imageSrc}
                              title={item.title}
                              href={itemHref}
                              size="xs"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                                  ×{item.quantity}
                                </span>
                                <OrderItemTitleLink item={item} className="truncate text-xs" />
                              </div>
                              {item.sku ? (
                                <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                                  {item.sku}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Customer & Courier */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">{order.customerName}</span>{" "}
                        ·{" "}
                        <a href={`tel:${order.phone}`} className="font-mono hover:text-indigo-600">
                          {order.phone}
                        </a>
                        <p className="truncate text-slate-500">{order.address}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <OriginBadge origin={order.origin} />
                        {booked ? (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                            {trk || tx("Booked")}
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                            {tx("Not Booked")}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
                      {canWrite ? (
                        <button
                          type="button"
                          disabled={packingBusy === order.id}
                          onClick={() => void handleMarkSinglePacked(order)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          {packingBusy === order.id ? "…" : tx("Pack")}
                        </button>
                      ) : null}
                      <Link
                        href={rowPrintHref}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {tx("Print")}
                      </Link>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="inline-flex h-7 items-center gap-0.5 rounded-md bg-slate-900 px-2.5 text-[11px] font-semibold text-white"
                      >
                        {tx("Details")}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden w-full overflow-x-auto md:block">
            <table className="w-full min-w-[68rem] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="sticky left-0 z-20 w-[195px] border-r border-slate-200/80 bg-slate-50 px-3 py-3 font-semibold">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={tx("Select all orders ready to pack")}
                        checked={allVisibleSelected}
                        onChange={() => setSelected(allVisibleSelected ? [] : visibleIds)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{tx("Order & Label")}</span>
                    </div>
                  </th>
                  <th className="min-w-[235px] px-3 py-3 font-semibold">{tx("Items to Pack & Weight")}</th>
                  <th className="min-w-[205px] px-3 py-3 font-semibold">{tx("Customer & Destination")}</th>
                  <th className="min-w-[145px] px-3 py-3 font-semibold">{tx("COD & Payment")}</th>
                  <th className="min-w-[175px] px-3 py-3 font-semibold">{tx("Courier & Tracking")}</th>
                  <th className="min-w-[140px] px-3 py-3 text-right font-semibold">{tx("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      {tx("No orders match the current filter.")}
                    </td>
                  </tr>
                ) : (
                  visibleItems.map((order, index) => {
                    const isSelected = selected.includes(order.id);
                    const booked = isSteadfastBooked(order, bookedCids);
                    const cid = bookedCids[order.id];
                    const trk = order.trackingNumber.trim();
                    const isDropship = Boolean(order.dropshipperId || order.channel === "dropship");
                    const isHeavy = (order.totalWeightGrams ?? 0) >= 3000;
                    const courierRisk = order.courierRiskSummary ?? null;
                    const trackHref = trk
                      ? /^https?:\/\//i.test(trk)
                        ? trk
                        : `https://steadfast.com.bd/t/${encodeURIComponent(trk)}`
                      : null;

                    return (
                      <tr
                        key={order.id}
                        className={cn(
                          "group transition-colors hover:bg-slate-50/90",
                          isSelected && "bg-indigo-50/35",
                        )}
                      >
                        {/* 1. Sticky Order & Branding Column */}
                        <td
                          className={cn(
                            "sticky left-0 z-10 border-r border-slate-200/70 px-3 py-3 align-top transition-colors",
                            isSelected
                              ? "bg-indigo-50/90 group-hover:bg-indigo-50"
                              : "bg-white group-hover:bg-slate-50",
                          )}
                        >
                          <div className="flex items-start gap-2">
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
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] font-medium tabular-nums text-slate-400">
                                  #{index + 1}
                                </span>
                                <Link
                                  href={`/admin/orders/${order.id}`}
                                  className="font-mono text-xs font-bold text-slate-900 hover:text-indigo-600"
                                >
                                  {order.number}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => void copyValue(`ord:${order.id}`, order.number)}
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

                              <p className="text-[11px] font-medium tabular-nums text-slate-500">
                                {formatDhakaDateTime(order.orderedAt ?? order.createdAt)}
                              </p>

                              <div className="flex flex-wrap items-center gap-1">
                                <OriginBadge origin={order.origin} />
                                {order.printedAt ? (
                                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                    {tx("Printed")}
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                    {tx("Unprinted")}
                                  </span>
                                )}
                                {order.callStatus === "not_called" ? (
                                  <CallStatusBadge status={order.callStatus} />
                                ) : null}
                              </div>

                              {isDropship ? (
                                <div className="inline-flex max-w-[155px] items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800 ring-1 ring-inset ring-indigo-200">
                                  <Store className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {tx("WL:")}{" "}
                                    {order.whiteLabelShopName ||
                                      order.partnerSummary?.shopName ||
                                      tx("Partner")}
                                  </span>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        {/* 2. Items to Pack (Thumbnail, Clickable Title, SKU, Qty, Swatch, Weight) */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-2">
                            {order.items.map((item) => {
                              const itemHref = resolveOrderItemProductHref(item);
                              return (
                                <div key={item.id} className="flex items-start gap-2">
                                  <OrderItemThumbnail
                                    imageSrc={item.imageSrc}
                                    title={item.title}
                                    href={itemHref}
                                    size="sm"
                                  />
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex items-start gap-1.5">
                                      <span className="mt-0.5 shrink-0 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                                        ×{item.quantity}
                                      </span>
                                      <p className="max-w-[205px] truncate text-xs">
                                        <OrderItemTitleLink item={item} />
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                      {item.sku ? (
                                        <span className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                                          {item.sku}
                                        </span>
                                      ) : null}
                                      {item.selection.map((sel, idx) => (
                                        <span key={idx} className="inline-flex items-center gap-1">
                                          {sel.swatch ? (
                                            <span
                                              className="size-2.5 rounded-full border border-slate-300"
                                              style={{ backgroundColor: sel.swatch }}
                                            />
                                          ) : null}
                                          <span className="font-medium text-slate-700">
                                            {sel.label}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                            {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                              <div className="pt-0.5">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ring-1 ring-inset",
                                    isHeavy
                                      ? "bg-amber-50 text-amber-800 ring-amber-200"
                                      : "bg-slate-100 text-slate-600 ring-slate-200",
                                  )}
                                >
                                  <Scale className="h-3 w-3" />
                                  {formatWeight(order.totalWeightGrams)}
                                  {isHeavy ? ` · ${tx("Heavy")}` : ""}
                                </span>
                              </div>
                            ) : null}
                          </div>
                        </td>

                        {/* 3. Customer & Destination */}
                        <td className="px-3 py-3 align-top">
                          <div className="max-w-[225px] space-y-1">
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
                                >
                                  BD {Math.round(courierRisk.overallSuccessRate)}%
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
                                onClick={() => void copyValue(`ph:${order.id}`, order.phone)}
                                className="text-slate-400 hover:text-slate-700"
                                title={tx("Copy phone")}
                              >
                                {copiedKey === `ph:${order.id}` ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                            <p className="line-clamp-2 text-[11px] leading-snug text-slate-600" title={order.address}>
                              {order.address}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-slate-500">
                              <span>
                                {[order.area, order.district].filter(Boolean).join(", ")}
                              </span>
                              <span className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-slate-700">
                                {order.deliveryZone === "inside" ? tx("Inside") : tx("Outside")}
                              </span>
                            </div>
                            {order.notes ? (
                              <p className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                                {tx("Note:")} {order.notes}
                              </p>
                            ) : null}
                          </div>
                        </td>

                        {/* 4. COD Due & Payment */}
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <div className="space-y-1">
                            <div>
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                {tx("COD Due")}
                              </span>
                              <p className="text-sm font-bold tabular-nums text-slate-900">
                                {formatTaka(order.dueAmount)}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              <PaymentBadge method={order.paymentMethod} />
                              <PaymentStatusBadge status={order.paymentStatus} />
                            </div>
                            {order.paidAmount > 0 ? (
                              <p className="text-[11px] font-medium tabular-nums text-emerald-700">
                                {tx("Paid:")} {formatTaka(order.paidAmount)} / {formatTaka(order.total)}
                              </p>
                            ) : (
                              <p className="text-[11px] tabular-nums text-slate-500">
                                {tx("Total:")} {formatTaka(order.total)}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* 5. Courier & Tracking */}
                        <td className="px-3 py-3 align-top">
                          {booked ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                                {tx("Steadfast Booked")}
                              </span>
                              {trk ? (
                                <div className="flex items-center gap-1">
                                  {trackHref ? (
                                    <a
                                      href={trackHref}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex max-w-[140px] items-center gap-0.5 truncate font-mono text-[11px] font-semibold text-indigo-600 hover:underline"
                                      title={trk}
                                    >
                                      <span className="truncate">{trk}</span>
                                      <ExternalLink className="h-3 w-3 shrink-0" />
                                    </a>
                                  ) : (
                                    <span className="max-w-[140px] truncate font-mono text-[11px] font-semibold text-slate-800">
                                      {trk}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void copyValue(`trk:${order.id}`, trk)}
                                    className="text-slate-400 hover:text-slate-700"
                                    title={tx("Copy tracking code")}
                                  >
                                    {copiedKey === `trk:${order.id}` ? (
                                      <Check className="h-3 w-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                  </button>
                                </div>
                              ) : null}
                              {cid ? (
                                <p className="font-mono text-[10px] text-slate-500">CID: {cid}</p>
                              ) : null}
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <p className="font-semibold text-slate-800">
                                {order.courierName || "Steadfast"}
                              </p>
                              <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                                {tx("Not Booked")}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* 6. Row Quick Actions */}
                        <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {canWrite ? (
                              <button
                                type="button"
                                disabled={packingBusy === order.id}
                                onClick={() => void handleMarkSinglePacked(order)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-600 hover:text-white disabled:opacity-50"
                                title={tx("Mark order as packed")}
                              >
                                <PackageCheck className="h-3.5 w-3.5" />
                                {packingBusy === order.id ? "…" : tx("Pack")}
                              </button>
                            ) : null}
                            <Link
                              href={buildAdminPrintHref({
                                ids: [order.id],
                                kind,
                                invoiceLayout,
                                labelLayout,
                              })}
                              className="inline-grid size-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                              title={tx("Print Invoice & Label")}
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </Link>
                            <Link
                              href={`/admin/orders/${order.id}`}
                              className="inline-grid size-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
                              title={tx("Open order details")}
                            >
                              <ChevronRight className="h-4 w-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Bulk Booking Results Modal (preserved) */}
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
                  <span className="font-semibold text-emerald-700">{bulkResult.booked}</span>{" "}
                  {tx("· Skipped")}{" "}
                  <span className="font-semibold text-slate-700">{bulkResult.skipped}</span>{" "}
                  {tx("· Failed")}{" "}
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

      {/* Request Rider Pickup Modal (preserved) */}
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

function PackMetric({
  label,
  value,
  sub,
  tone = "slate",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "slate" | "amber" | "emerald" | "indigo";
}) {
  const color =
    tone === "amber"
      ? "text-amber-700"
      : tone === "emerald"
        ? "text-emerald-700"
        : tone === "indigo"
          ? "text-indigo-700"
          : "text-slate-900";

  return (
    <div className="min-w-[148px] shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] sm:min-w-0">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <p className={cn("mt-0.5 text-lg font-bold tabular-nums", color)}>{value}</p>
      <p className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</p>
    </div>
  );
}
