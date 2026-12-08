"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  CALL_STATUSES,
  CALL_STATUS_LABEL,
  OFFLINE_PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  isPaymentMethod,
  nextOrderStatuses,
  type CallStatus,
  type OfflineLineInput,
  type OfflinePaymentMethod,
} from "@/lib/admin/orders-desk";
import {
  getDeskOrder,
  patchDeskOrder,
  recordOrderPayment,
  replaceOrderItems,
} from "@/lib/mart-api/orders-desk";
import {
  approveOrderPricingReview,
  type MartOrder,
  type MartOrderItem,
} from "@/lib/mart-api/orders";
import { MartApiError } from "@/lib/mart-api/products";
import { formatTaka, whatsappHref, type OrderStatus } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { formatWeight } from "@/lib/weight";

import {
  ADMIN_ORDER_STATUS_LABEL,
  AdminNotice,
  ORDER_STATUS_MARK,
  OrderStatusBadge,
  adminFieldClass,
} from "../../_components/admin-ui";
import { ImpactDeleteModal, type ImpactDeleteTarget } from "../../_components/impact-delete-modal";
import { useIsSuperadmin } from "../../_components/use-superadmin";
import { CallStatusBadge, DuplicateWarning, HistoryBadge, OriginBadge, PaymentStatusBadge } from "./order-badges";
import { CustomerRiskBadge } from "./customer-risk-badge";
import { ProductPicker } from "./product-picker";
import { SteadfastOrderCard } from "./steadfast-order-card";
import { useAdminPermissions } from "@/app/admin/_hooks/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";

const FLOW: OrderStatus[] = ["new", "confirmed", "packed", "shipped", "delivered"];

const COURIERS = ["Steadfast", "Pathao", "RedX", "Paperfly", "Sundarban Courier", "SA Paribahan", "eCourier", "Delivery Tiger", "Carrybee", "Bangladesh Post"] as const;

type DraftLine = {
  key: string;
  productId: string | null;
  variantId: string | null;
  title: string;
  imageSrc: string;
  sku: string;
  quantity: string;
  unitPrice: string;
  priceEdited: boolean;
  selection: MartOrderItem["selection"];
};

function linesFrom(order: MartOrder): DraftLine[] {
  return order.items.map((item) => ({
    key: item.id,
    productId: item.productId,
    variantId: item.variantId,
    title: item.title,
    imageSrc: item.imageSrc,
    sku: item.sku,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
    priceEdited: true,
    selection: item.selection,
  }));
}

const labelClass = "block text-[11px] font-semibold uppercase tracking-wide text-slate-500";

export function OrderDetail({ orderId }: { orderId: string }) {
  const { tx } = useI18n();
  const router = useRouter();
  const canDelete = useIsSuperadmin();
  const { canWrite } = useAdminPermissions();
  const canWriteOrders = canWrite("orders");
  const [order, setOrder] = useState<MartOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [courier, setCourier] = useState("");
  const [customCourier, setCustomCourier] = useState(false);
  const [tracking, setTracking] = useState("");
  const [notes, setNotes] = useState("");
  const [drafts, setDrafts] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [delivery, setDelivery] = useState("0");
  const [savingItems, setSavingItems] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ImpactDeleteTarget | null>(null);
  const [collectOpen, setCollectOpen] = useState(false);
  const [collectAmount, setCollectAmount] = useState("");
  const [collectMethod, setCollectMethod] = useState<OfflinePaymentMethod>("cash");
  const [collectRef, setCollectRef] = useState("");
  const [collectNote, setCollectNote] = useState("");
  const [collecting, setCollecting] = useState(false);
  const [approveReviewOpen, setApproveReviewOpen] = useState(false);
  const [approvingReview, setApprovingReview] = useState(false);
  const [approveReviewError, setApproveReviewError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getDeskOrder(orderId)
      .then((next) => {
        if (cancelled) return;
        setOrder(next);
        setCourier(next.courierName);
        setCustomCourier(next.courierName.trim().length > 0 && !COURIERS.includes(next.courierName as (typeof COURIERS)[number]));
        setTracking(next.trackingNumber);
        setNotes(next.notes);
        setDrafts(linesFrom(next));
        setDiscount(String(next.manualDiscount));
        setDelivery(String(next.shipping));
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        if (reason instanceof MartApiError && reason.message === "Order not found") setMissing(true);
        else setError(reason instanceof MartApiError ? reason.message : "Could not load this order.");
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (!order && !missing && !error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm" aria-busy="true">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
      </div>
    );
  }
  
  if (!order) {
    return (
      <section className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-20 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">{missing ? tx("Order not found") : tx("Could not load the order")}</h1>
        <p className="mt-1 text-sm text-slate-500">{error ?? "This order is not in the list."}</p>
        <Link href="/admin/orders/list" className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800">
          {tx("Back to orders")}
        </Link>
      </section>
    );
  }

  const next = order.nextStatuses ?? nextOrderStatuses(order.status, null);
  const editable = order.status === "new";
  const placed = formatDhakaDateTime(order.orderedAt ?? order.createdAt);

  async function changeStatus(status: OrderStatus) {
    if ((status === "cancelled" || status === "returned") && !window.confirm(`Mark ${order!.number} as ${tx(ADMIN_ORDER_STATUS_LABEL[status])}? Stock goes back. This is not a delete.`)) return;
    try {
      const saved = await patchDeskOrder(order!.id, { status });
      setOrder(saved);
      setNotice(`Status set to ${tx(ADMIN_ORDER_STATUS_LABEL[status])}.`);
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not update this order.");
    }
  }

  async function saveCall(status: CallStatus) {
    try {
      const saved = await patchDeskOrder(order!.id, { callStatus: status });
      setOrder(saved);
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not update the call status.");
    }
  }

  async function saveShipment() {
    try {
      const saved = await patchDeskOrder(order!.id, { courierName: courier, trackingNumber: tracking });
      setOrder(saved);
      setNotice("Courier saved.");
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not save the courier.");
    }
  }

  async function saveNotes() {
    try {
      const saved = await patchDeskOrder(order!.id, { notes });
      setOrder(saved);
      setNotice("Note saved.");
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not save the note.");
    }
  }

  async function saveItems() {
    const missingProduct = drafts.some((line) => !line.productId);
    if (missingProduct) {
      setError("A product on this order was removed, so the lines cannot be replaced.");
      return;
    }
    const items: OfflineLineInput[] = drafts.map((line) => ({
      productId: line.productId!,
      variantId: line.variantId,
      quantity: Number(line.quantity),
      unitPrice: Number(line.unitPrice),
      priceEdited: line.priceEdited,
    }));
    setSavingItems(true);
    try {
      const saved = await replaceOrderItems(order!.id, {
        items,
        manualDiscount: Number(discount) || 0,
        deliveryCharge: delivery.trim() ? Number(delivery) : null,
      });
      setOrder(saved);
      setDrafts(linesFrom(saved));
      setDiscount(String(saved.manualDiscount));
      setDelivery(String(saved.shipping));
      setNotice("Items saved. Totals are from the server.");
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not update the items.");
    } finally {
      setSavingItems(false);
    }
  }

  async function collectPayment() {
    if (!order || collecting) return;
    const amount = Math.trunc(Number(collectAmount));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount greater than ৳0.");
      return;
    }
    if (amount > order.dueAmount) {
      setError(`Amount cannot exceed the remaining due balance (${formatTaka(order.dueAmount)}).`);
      return;
    }
    setCollecting(true);
    try {
      const saved = await recordOrderPayment(order.id, {
        amount,
        paymentMethod: collectMethod,
        paymentReference: collectRef,
        note: collectNote,
      });
      setOrder(saved);
      setCollectOpen(false);
      setCollectAmount("");
      setCollectRef("");
      setCollectNote("");
      setError(null);
      setNotice(`Recorded payment of ${formatTaka(amount)}. Remaining due: ${formatTaka(saved.dueAmount)}.`);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not record payment.");
    } finally {
      setCollecting(false);
    }
  }

  return (
    <div className="space-y-4 pb-10">
      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p> : null}
      {order.duplicateWarning ? <DuplicateWarning /> : null}

      {/* Main Header Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{tx("Order")}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{order.number}</h1>
              <OrderStatusBadge status={order.status} />
              <OriginBadge origin={order.origin} />
              {order.dropshipperId ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                  <MaterialIcon name="storefront" className="text-[14px] text-indigo-600" />
                  {tx("Dropship ·")} {order.whiteLabelShopName || tx("Partner")}
                </span>
              ) : null}
              {order.needsAdminReview ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 ring-1 ring-inset ring-amber-300/80">
                  <MaterialIcon name="gavel" className="text-[14px] text-amber-700" />
                  {tx("Needs pricing review")}
                </span>
              ) : null}
              {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700 ring-1 ring-inset ring-slate-200/80">
                  <MaterialIcon name="scale" className="text-[14px] text-slate-500" />
                  {tx("Parcel Weight:")} {formatWeight(order.totalWeightGrams)}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm font-medium text-slate-500">{placed}</p>
            {order.printedAt ? <p className="mt-1 text-[11px] font-medium text-slate-400">{tx("Printed")} {formatDhakaDateTime(order.printedAt)}</p> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {order.needsAdminReview && canWriteOrders ? (
              <button
                type="button"
                disabled={approvingReview}
                onClick={() => {
                  setApproveReviewError(null);
                  setApproveReviewOpen(true);
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50"
              >
                <MaterialIcon name="verified" className="text-[16px]" />
                {approvingReview ? tx("Approving...") : tx("Approve pricing review")}
              </button>
            ) : null}
            {next.map((status) => (
              <button key={status} type="button" onClick={() => void changeStatus(status)} className={cn("h-9 rounded-lg px-4 text-sm font-semibold transition", status === "cancelled" || status === "returned" ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "bg-slate-900 text-white hover:bg-slate-800")}>
                {status === "confirmed" ? tx("Confirm") : status === "packed" ? tx("Mark packed") : status === "shipped" ? tx("Mark shipped") : status === "delivered" ? tx("Mark delivered") : tx(ADMIN_ORDER_STATUS_LABEL[status])}
              </button>
            ))}
            <Link href={`/admin/orders/print?ids=${order.id}&kind=both`} className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
              {tx("Print")}
            </Link>
            {canDelete ? (
              <button
                type="button"
                onClick={() =>
                  setDeleteTarget({
                    entity: "order",
                    id: order.id,
                    label: order.number,
                  })
                }
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <MaterialIcon name="delete_outline" className="text-[17px]" />
                {tx("Delete")}
              </button>
            ) : null}
          </div>
        </div>
        <Timeline order={order} />
      </section>

      {approveReviewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-pricing-review-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2
              id="approve-pricing-review-title"
              className="text-base font-semibold text-slate-900"
            >
              {tx("Approve pricing review?")}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {tx(
                "This clears the pricing-review hold on this storefront order so the partner can confirm and forward it to Implesia.",
              )}
            </p>
            {approveReviewError ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {approveReviewError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={approvingReview}
                onClick={() => {
                  setApproveReviewError(null);
                  setApproveReviewOpen(false);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={approvingReview}
                onClick={async () => {
                  setApprovingReview(true);
                  setApproveReviewError(null);
                  try {
                    const updated = await approveOrderPricingReview(order.id);
                    setOrder(updated);
                    setApproveReviewOpen(false);
                    setNotice(tx("Pricing review approved. The partner can now forward this order."));
                  } catch (reason) {
                    setApproveReviewError(
                      reason instanceof MartApiError
                        ? reason.message
                        : "Could not approve pricing review.",
                    );
                  } finally {
                    setApprovingReview(false);
                  }
                }}
                className="h-9 rounded-lg bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {approvingReview ? tx("Approving...") : tx("Confirm & Approve")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        
        {/* Main Content Column */}
        <div className="space-y-4">
          
          {/* Items Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">{tx("Items")}</h2>
              {order.couponCode ? (
                <p className="text-[11px] font-medium text-slate-500">{tx("Coupon")} {order.couponCode}{order.couponDiscount != null ? ` · −${formatTaka(order.couponDiscount)}` : ""}</p>
              ) : null}
            </div>
            
            {editable ? (
              <div className="mt-3">
                <ProductPicker
                  label={tx("Add a product")}
                  onPick={(choice) => {
                    setDrafts((current) => [
                      ...current,
                      {
                        key: `${choice.productId}:${choice.variantId ?? "new"}:${current.length}`,
                        productId: choice.productId,
                        variantId: choice.variantId,
                        title: choice.title,
                        imageSrc: choice.imageSrc,
                        sku: choice.sku,
                        quantity: "1",
                        unitPrice: String(choice.unitPrice),
                        priceEdited: false,
                        selection: [],
                      },
                    ]);
                  }}
                />
              </div>
            ) : (
              <p className="mt-2 text-[11px] font-medium text-slate-500">{tx("Items can be edited only while the order is new.")}</p>
            )}
            
            <ul className="mt-3 divide-y divide-slate-100">
              {(editable ? drafts : linesFrom(order)).map((line) => (
                <li key={line.key} className="flex gap-3 py-3">
                  {line.imageSrc ? (
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                      <Image src={line.imageSrc} alt="" fill sizes="48px" className="object-cover" />
                    </span>
                  ) : <span className="size-12 shrink-0 rounded-lg border border-slate-200 bg-slate-50" />}
                  
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{line.title}</p>
                    <p className="truncate text-[11px] font-medium text-slate-500">
                      {[line.sku, ...line.selection.map((choice) => choice.label)].filter(Boolean).join(" · ") || "—"}
                    </p>
                    
                    {editable ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input aria-label={`Quantity for ${line.title}`} value={line.quantity} onChange={(event) => setDrafts((current) => current.map((item) => item.key === line.key ? { ...item, quantity: event.target.value } : item))} className={cn(adminFieldClass, "h-8 w-16 text-center text-xs")} />
                        <input aria-label={`Price for ${line.title}`} value={line.unitPrice} onChange={(event) => setDrafts((current) => current.map((item) => item.key === line.key ? { ...item, unitPrice: event.target.value, priceEdited: true } : item))} className={cn(adminFieldClass, "h-8 w-24 text-right text-xs")} />
                        <button type="button" className="text-[11px] font-semibold text-rose-600 transition hover:text-rose-700 px-2 py-1 rounded hover:bg-rose-50" onClick={() => setDrafts((current) => current.filter((item) => item.key !== line.key))}>{tx("Remove")}</button>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm font-medium text-slate-700 tabular-nums">{line.quantity} × {formatTaka(Number(line.unitPrice))}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            
            {editable ? (
              <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                <label className={labelClass}>
                  {tx("Discount")}
                  <input value={discount} onChange={(event) => setDiscount(event.target.value)} className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")} />
                </label>
                <label className={labelClass}>
                  {tx("Delivery charge")}
                  <input value={delivery} onChange={(event) => setDelivery(event.target.value)} className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")} />
                </label>
                <button type="button" disabled={savingItems} onClick={() => void saveItems()} className="mt-1 h-9 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 sm:col-span-2">
                  {savingItems ? tx("Saving…") : tx("Save items")}
                </button>
                <p className="text-[11px] font-medium text-slate-500 sm:col-span-2">{tx("Saving sends the lines to the server. Totals and stock come back from that response.")}</p>
              </div>
            ) : null}
          </section>

          {/* Activity Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">{tx("Activity")}</h2>
            {order.activity.length === 0 ? <p className="mt-3 text-sm italic text-slate-500">{tx("No activity yet.")}</p> : (
              <ol className="mt-3 space-y-3">
                {order.activity.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-0.5">
                    <p className="text-sm font-medium text-slate-900">{entry.summary}</p>
                    <p className="text-[11px] font-medium text-slate-500">{entry.actorName || tx("Staff")} · {formatDhakaDateTime(entry.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-4">
          
          {/* Customer Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">{tx("Customer")}</h2>
            <div className="mt-3">
              <p className="font-medium text-slate-900">{order.customerName}</p>
              <p className="text-sm font-medium text-slate-600">{order.phone}</p>
              {order.email ? <p className="text-sm font-medium text-slate-600">{order.email}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                {order.customerHistory ? <HistoryBadge history={order.customerHistory} /> : null}
                <CallStatusBadge status={order.callStatus} />
              </div>
              <CustomerRiskBadge phone={order.phone} />
            </div>
            
            <label className={cn(labelClass, "mt-4")} htmlFor="call-status">
              {tx("Call status")}
              <select id="call-status" value={order.callStatus} onChange={(event) => void saveCall(event.target.value as CallStatus)} className={cn(adminFieldClass, "mt-1.5 h-9 text-sm font-medium")}>
                {CALL_STATUSES.map((status) => (
                  <option key={status} value={status}>{tx(CALL_STATUS_LABEL[status])}</option>
                ))}
              </select>
            </label>
            
            <a href={whatsappHref(order.phone)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 transition hover:text-emerald-700">
              <MaterialIcon name="chat" className="text-[16px]" /> {tx("Contact on WhatsApp")}
            </a>
            
            <h3 className="mt-5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 border-t border-slate-100 pt-3">{tx("Shipping Address")}</h3>
            <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-700">{order.address}</p>
            <p className="text-xs font-medium text-slate-500">{order.area}, {order.district}</p>
          </section>

          {/* Payment Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">{tx("Payment Summary")}</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="font-medium text-slate-500">{tx("Method")}</dt>
                <dd className="font-medium text-slate-900">{isPaymentMethod(order.paymentMethod) ? tx(PAYMENT_METHOD_LABEL[order.paymentMethod]) : order.paymentMethod}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-medium text-slate-500">{tx("Status")}</dt>
                <dd><PaymentStatusBadge status={order.paymentStatus} /></dd>
              </div>
              <Info label={tx("Subtotal")} value={formatTaka(order.subtotal)} />
              {order.couponDiscount ? <Info label={tx("Coupon")} value={`−${formatTaka(order.couponDiscount)}`} /> : null}
              <Info label={tx("Discount")} value={formatTaka(order.manualDiscount)} />
              {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                <Info label={tx("Parcel Weight")} value={formatWeight(order.totalWeightGrams)} />
              ) : null}
              <Info label={tx("Delivery")} value={formatTaka(order.shipping)} />
              <Info label={tx("Total")} value={formatTaka(order.total)} />
              <Info label={tx("Paid")} value={formatTaka(order.paidAmount)} />
              
              <div className="flex items-center justify-between border-t border-slate-200 pt-3 mt-1">
                <dt className="font-semibold text-slate-900">{tx("Due")}</dt>
                <dd className="text-base font-semibold tabular-nums text-slate-900">{formatTaka(order.dueAmount)}</dd>
              </div>
              {order.dropshipperId ? (
                <div className="mt-2 space-y-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/50 p-2.5 text-xs">
                  <p className="font-semibold text-indigo-900">
                    {tx("Dropship Breakdown (")}{order.whiteLabelShopName || tx("Partner")})
                  </p>
                  <div className="flex justify-between text-indigo-800">
                    <span>{tx("Wholesale Total")}</span>
                    <span className="font-semibold tabular-nums">
                      {formatTaka(order.dropshipWholesaleTotal ?? 0)}
                    </span>
                  </div>
                  {(order.dropshipPlatformFee ?? 0) > 0 ? (
                    <div className="flex justify-between text-indigo-800">
                      <span>{tx("Platform &amp; Packaging Fee")}</span>
                      <span className="font-semibold tabular-nums">
                        {formatTaka(order.dropshipPlatformFee ?? 0)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-indigo-200/70 pt-1 font-semibold text-emerald-700">
                    <span>{tx("Dropshipper Profit")}</span>
                    <span className="tabular-nums">
                      {formatTaka(order.dropshipProfitAmount ?? 0)}
                    </span>
                  </div>
                </div>
              ) : null}
              {order.paymentReference ? <Info label={tx("Reference")} value={order.paymentReference} /> : null}
            </dl>

            {/* Collect Payment / Update Paid Amount */}
            {order.dueAmount > 0 && order.status !== "cancelled" && order.status !== "returned" ? (
              <div className="mt-4 border-t border-slate-100 pt-3.5">
                {!collectOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCollectAmount(String(order.dueAmount));
                      setCollectOpen(true);
                    }}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b3d39] px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09322f]"
                  >
                    <MaterialIcon name="payments" className="text-[16px]" />
                    {tx("Collect Payment / Update Paid Amount")}
                  </button>
                ) : (
                  <div className="space-y-2.5 rounded-xl border border-teal-200/80 bg-teal-50/40 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0b3d39]">{tx("Record Payment")}</span>
                      <button
                        type="button"
                        onClick={() => setCollectOpen(false)}
                        className="text-xs font-medium text-slate-500 hover:text-slate-900"
                      >
                        {tx("Cancel")}
                      </button>
                    </div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-600">
                      {tx("Amount Received (Max")} {formatTaka(order.dueAmount)})
                      <input
                        type="number"
                        min={1}
                        max={order.dueAmount}
                        value={collectAmount}
                        onChange={(event) => setCollectAmount(event.target.value)}
                        className={cn(adminFieldClass, "mt-1 h-8 text-sm")}
                      />
                    </label>
                    <label className="block text-[11px] font-semibold uppercase text-slate-600">
                      {tx("Method")}
                      <select
                        value={collectMethod}
                        onChange={(event) =>
                          setCollectMethod(event.target.value as OfflinePaymentMethod)
                        }
                        className={cn(adminFieldClass, "mt-1 h-8 text-xs")}
                      >
                        {OFFLINE_PAYMENT_METHODS.filter((m) => m !== "due").map((m) => (
                          <option key={m} value={m}>
                            {tx(PAYMENT_METHOD_LABEL[m])}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-semibold uppercase text-slate-600">
                      {tx("Reference (Optional)")}
                      <input
                        value={collectRef}
                        onChange={(event) => setCollectRef(event.target.value)}
                        placeholder={tx("TrxID or receipt #")}
                        className={cn(adminFieldClass, "mt-1 h-8 text-xs")}
                      />
                    </label>
                    <label className="block text-[11px] font-semibold uppercase text-slate-600">
                      {tx("Note (Optional)")}
                      <input
                        value={collectNote}
                        onChange={(event) => setCollectNote(event.target.value)}
                        placeholder={tx("e.g. Received via bKash")}
                        className={cn(adminFieldClass, "mt-1 h-8 text-xs")}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={collecting}
                      onClick={() => void collectPayment()}
                      className="h-8 w-full rounded-lg bg-[#0b3d39] px-3 text-xs font-semibold text-white transition hover:bg-[#09322f] disabled:opacity-50"
                    >
                      {collecting ? tx("Recording…") : tx("Confirm Payment")}
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </section>

          {/* Steadfast Courier Card (Phase 25) */}
          <SteadfastOrderCard
            key={order.id}
            order={order}
            onOrderSynced={(patch) => {
              if (patch.courierName !== undefined) {
                setCourier(patch.courierName);
                setCustomCourier(false);
              }
              if (patch.trackingNumber !== undefined) {
                setTracking(patch.trackingNumber);
              }
              void getDeskOrder(order.id)
                .then((fresh) => {
                  setOrder(fresh);
                  setCourier(fresh.courierName);
                  setTracking(fresh.trackingNumber);
                })
                .catch(() => undefined);
            }}
          />

          {/* Courier Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">{tx("Courier")}</h2>
            <div className="mt-3 space-y-3">
              <label className={labelClass} htmlFor="courier-name">
                {tx("Courier")}
                <select
                  id="courier-name"
                  value={customCourier ? "__other__" : courier}
                  onChange={(event) => {
                    if (event.target.value === "__other__") {
                      setCustomCourier(true);
                      if (COURIERS.includes(courier as (typeof COURIERS)[number])) setCourier("");
                      return;
                    }
                    setCustomCourier(false);
                    setCourier(event.target.value);
                  }}
                  className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")}
                >
                  <option value="">{tx("Select a courier")}</option>
                  {COURIERS.map((name) => <option key={name} value={name}>{name}</option>)}
                  <option value="__other__">{tx("Other")}</option>
                </select>
              </label>
              {customCourier ? (
                <input aria-label={tx("Courier name")} value={courier} onChange={(event) => setCourier(event.target.value)} placeholder={tx("Enter custom courier name")} className={cn(adminFieldClass, "h-9 text-sm")} />
              ) : null}
              <label className={labelClass} htmlFor="tracking-number">
                {tx("Tracking / consignment ID")}
                <input id="tracking-number" value={tracking} onChange={(event) => setTracking(event.target.value)} placeholder={tx("e.g. 123456789")} className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")} />
              </label>
              <button type="button" onClick={() => void saveShipment()} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
                {tx("Save Courier")}
              </button>
            </div>
          </section>

          {/* Notes Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">{tx("Notes")}</h2>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder={tx("Add a note about this order...")} className={cn(adminFieldClass, "mt-3 h-auto py-2 text-sm leading-relaxed")} />
            <button type="button" onClick={() => void saveNotes()} className="mt-3 h-9 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
              {tx("Save Note")}
            </button>
          </section>
        </div>
      </div>

      <ImpactDeleteModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => router.replace("/admin/orders/list")}
      />
    </div>
  );
}

function Timeline({ order }: { order: MartOrder }) {
  const { tx } = useI18n();
  const closed = order.status === "cancelled" || order.status === "returned";
  const steps = closed
    ? [
        { id: "placed", label: "Order placed", detail: formatDhakaDateTime(order.orderedAt ?? order.createdAt), state: "done" as const },
        { id: order.status, label: tx(ADMIN_ORDER_STATUS_LABEL[order.status]), detail: order.status === "returned" ? formatDhakaDateTime(order.returnedAt) : tx("Stock was put back."), state: "current" as const },
      ]
    : FLOW.map((step, index) => {
        const current = FLOW.indexOf(order.status);
        const state = index < current ? "done" as const : index === current ? "current" as const : "upcoming" as const;
        const detail = step === "delivered" ? formatDhakaDateTime(order.deliveredAt) : step === "new" ? formatDhakaDateTime(order.orderedAt ?? order.createdAt) : "";
        return { id: step, label: step === "new" ? tx("Order placed") : tx(ADMIN_ORDER_STATUS_LABEL[step]), detail, state };
      });
  return (
    <ol className="mt-5">
      {steps.map((step, index) => (
        <li key={step.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3">
          <span className="flex flex-col items-center">
            <span className={cn("mt-1 size-2.5 rounded-full ring-4", step.state === "upcoming" ? "bg-slate-300 ring-slate-100" : step.state === "done" ? "bg-emerald-600 ring-emerald-50" : cn(ORDER_STATUS_MARK[order.status], "ring-white"))} />
            {index < steps.length - 1 ? <span className="w-px flex-1 bg-slate-200" /> : null}
          </span>
          <span className={cn("pb-4", index === steps.length - 1 && "pb-0")}>
            <span className={cn("block text-sm font-medium", step.state === "upcoming" ? "text-slate-400" : "text-slate-900")}>{step.label}</span>
            {step.detail && step.detail !== "—" ? <span className="mt-0.5 block text-[11px] font-medium text-slate-500">{step.detail}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900 tabular-nums">{value}</dd>
    </div>
  );
}