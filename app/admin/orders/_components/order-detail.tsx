"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
  Wallet,
} from "lucide-react";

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
  type OrderWalletSettlement,
} from "@/lib/mart-api/orders";
import { MartApiError } from "@/lib/mart-api/products";
import { formatTaka, whatsappHref, type OrderStatus } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { formatWeight } from "@/lib/weight";
import { useAdminPermissions } from "@/app/admin/_hooks/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";

import {
  ADMIN_ORDER_STATUS_LABEL,
  AdminNotice,
  OrderStatusBadge,
  adminFieldClass,
} from "../../_components/admin-ui";
import { ImpactDeleteModal, type ImpactDeleteTarget } from "../../_components/impact-delete-modal";
import { useIsSuperadmin } from "../../_components/use-superadmin";
import {
  CallStatusBadge,
  DuplicateWarning,
  HistoryBadge,
  OriginBadge,
  PaymentStatusBadge,
} from "./order-badges";
import { CustomerRiskBadge } from "./customer-risk-badge";
import { ProductPicker } from "./product-picker";
import { SteadfastOrderCard } from "./steadfast-order-card";

const FLOW: OrderStatus[] = ["new", "confirmed", "packed", "shipped", "delivered"];

const COURIERS = [
  "Steadfast",
  "Pathao",
  "RedX",
  "Paperfly",
  "Sundarban Courier",
  "SA Paribahan",
  "eCourier",
  "Delivery Tiger",
  "Carrybee",
  "Bangladesh Post",
] as const;

type DraftLine = {
  key: string;
  productId: string | null;
  variantId: string | null;
  title: string;
  slug: string;
  imageSrc: string;
  sku: string;
  quantity: string;
  unitPrice: string;
  regularPrice: number | null;
  totalPercent: number | null;
  unitWeightGrams: number | null;
  priceEdited: boolean;
  selection: MartOrderItem["selection"];
};

function linesFrom(order: MartOrder): DraftLine[] {
  return order.items.map((item) => ({
    key: item.id,
    productId: item.productId,
    variantId: item.variantId,
    title: item.title,
    slug: item.slug,
    imageSrc: item.imageSrc,
    sku: item.sku,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
    regularPrice: item.regularPrice,
    totalPercent: item.totalPercent,
    unitWeightGrams: item.unitWeightGrams ?? null,
    priceEdited: true,
    selection: item.selection,
  }));
}

function zoneLabel(zone: string) {
  if (zone === "inside") return "Inside Dhaka";
  if (zone === "suburban") return "Dhaka Suburban";
  return "Outside Dhaka";
}

function titleCase(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function walletBadgeStyle(status: OrderWalletSettlement["status"]) {
  if (status === "credited") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (status === "pending") {
    return "bg-amber-50 text-amber-800 ring-amber-200";
  }
  if (status === "clawed_back") {
    return "bg-rose-50 text-rose-700 ring-rose-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function riskToneClass(level: "low" | "medium" | "high" | "unknown") {
  if (level === "low") return { pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", bar: "bg-emerald-500", text: "text-emerald-700" };
  if (level === "medium") return { pill: "bg-amber-50 text-amber-800 ring-amber-200", bar: "bg-amber-500", text: "text-amber-700" };
  if (level === "high") return { pill: "bg-rose-50 text-rose-700 ring-rose-200", bar: "bg-rose-500", text: "text-rose-700" };
  return { pill: "bg-slate-100 text-slate-600 ring-slate-200", bar: "bg-slate-400", text: "text-slate-600" };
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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [courier, setCourier] = useState("");
  const [customCourier, setCustomCourier] = useState(false);
  const [tracking, setTracking] = useState("");
  const [notes, setNotes] = useState("");
  const [drafts, setDrafts] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [delivery, setDelivery] = useState("0");
  const [savingItems, setSavingItems] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ImpactDeleteTarget | null>(null);

  // Payment collection form state
  const [collectOpen, setCollectOpen] = useState(false);
  const [collectAmount, setCollectAmount] = useState("");
  const [collectMethod, setCollectMethod] = useState<OfflinePaymentMethod>("cash");
  const [collectRef, setCollectRef] = useState("");
  const [collectNote, setCollectNote] = useState("");
  const [collecting, setCollecting] = useState(false);

  // Pricing review approval dialog state
  const [approveReviewOpen, setApproveReviewOpen] = useState(false);
  const [approvingReview, setApprovingReview] = useState(false);
  const [approveReviewError, setApproveReviewError] = useState<string | null>(null);

  // Cancel / Return reason dialog state
  const [closeModalStatus, setCloseModalStatus] = useState<"cancelled" | "returned" | null>(null);
  const [closeReason, setCloseReason] = useState("");
  const [submittingClose, setSubmittingClose] = useState(false);

  // Technical metadata collapsible
  const [techOpen, setTechOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getDeskOrder(orderId)
      .then((next) => {
        if (cancelled) return;
        setOrder(next);
        setCourier(next.courierName);
        setCustomCourier(
          next.courierName.trim().length > 0 &&
            !COURIERS.includes(next.courierName as (typeof COURIERS)[number]),
        );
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

  async function copyValue(key: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  if (!order && !missing && !error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm" aria-busy="true">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-teal-700" />
      </div>
    );
  }

  if (!order) {
    return (
      <section className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-20 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">
          {missing ? tx("Order not found") : tx("Could not load the order")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{error ?? "This order is not in the list."}</p>
        <Link
          href="/admin/orders/list"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          {tx("Back to orders")}
        </Link>
      </section>
    );
  }

  const next = order.nextStatuses ?? nextOrderStatuses(order.status, null);
  const editable = order.status === "new";
  const placed = formatDhakaDateTime(order.orderedAt ?? order.createdAt);
  const isDropship = Boolean(order.dropshipperId || order.channel === "dropship");
  const partner = order.partnerSummary ?? null;
  const wallet = order.walletSettlement ?? null;
  const courierRisk = order.courierRiskSummary ?? null;
  const closure = order.closureReason ?? null;
  const needsPricingReview = Boolean(order.needsAdminReview || wallet?.pricingReviewRequired);
  const hasWhiteLabel = Boolean(
    order.whiteLabelShopName || order.whiteLabelShopPhone || order.whiteLabelLogoUrl,
  );
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const implesiaNetReceivable = isDropship
    ? (order.dropshipWholesaleTotal ?? 0) + order.shipping + (order.dropshipPlatformFee ?? 0)
    : order.total;

  async function changeStatus(status: OrderStatus, statusReason?: string) {
    if ((status === "cancelled" || status === "returned") && statusReason === undefined) {
      setCloseReason("");
      setCloseModalStatus(status);
      return;
    }
    try {
      const saved = await patchDeskOrder(order!.id, { status, statusReason });
      setOrder(saved);
      setNotice(`Status set to ${tx(ADMIN_ORDER_STATUS_LABEL[status])}.`);
      setError(null);
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not update this order.");
    }
  }

  async function confirmCloseWithReason() {
    if (!closeModalStatus || submittingClose) return;
    setSubmittingClose(true);
    try {
      await changeStatus(closeModalStatus, closeReason.trim());
      setCloseModalStatus(null);
      setCloseReason("");
    } finally {
      setSubmittingClose(false);
    }
  }

  async function saveCall(status: CallStatus) {
    try {
      const saved = await patchDeskOrder(order!.id, { callStatus: status });
      setOrder(saved);
      setNotice(`Call status updated to ${tx(CALL_STATUS_LABEL[status])}.`);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not update the call status.",
      );
    }
  }

  async function saveShipment() {
    try {
      const saved = await patchDeskOrder(order!.id, {
        courierName: courier,
        trackingNumber: tracking,
      });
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
    if (drafts.some((line) => !line.productId)) {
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
      setError(
        `Amount cannot exceed the remaining due balance (${formatTaka(order.dueAmount)}).`,
      );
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
      setNotice(
        `Recorded payment of ${formatTaka(amount)}. Remaining due: ${formatTaka(saved.dueAmount)}.`,
      );
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not record payment.");
    } finally {
      setCollecting(false);
    }
  }

  return (
    <div className="space-y-4 pb-10">
      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </p>
      ) : null}

      {/* High-Priority Conditional Ops Alerts */}
      {needsPricingReview ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold">{tx("Pricing review hold active")}</p>
              <p className="mt-0.5 text-xs text-amber-900/90">
                {wallet?.pricingReviewReason ||
                  tx(
                    "This storefront order requires admin pricing approval before the partner can forward it to Implesia.",
                  )}
              </p>
            </div>
          </div>
          {canWriteOrders ? (
            <button
              type="button"
              disabled={approvingReview}
              onClick={() => {
                setApproveReviewError(null);
                setApproveReviewOpen(true);
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {approvingReview ? tx("Approving...") : tx("Approve Pricing")}
            </button>
          ) : null}
        </div>
      ) : null}

      {order.duplicateWarning ? <DuplicateWarning /> : null}

      {order.callToConfirmFlag ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs font-medium text-indigo-900">
          <Phone className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden />
          <span>
            {tx("Call-to-Confirm Required:")}{" "}
            {tx("New partner order — confirm delivery details by phone before packing or dispatch.")}
          </span>
        </div>
      ) : null}

      {/* Top Hero Header + Workflow Actions + Lifecycle Stepper */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Link href="/admin/orders" className="hover:text-slate-800">
                {tx("Orders")}
              </Link>
              <span>/</span>
              <Link href="/admin/orders/list" className="hover:text-slate-800">
                {tx("List")}
              </Link>
              <span>/</span>
              <span className="font-mono text-slate-700">{order.number}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {order.number}
              </h1>
              <button
                type="button"
                onClick={() => void copyValue("order_number", order.number)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                title={tx("Copy order number")}
              >
                {copiedKey === "order_number" ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "order_number" ? tx("Copied") : tx("Copy")}
              </button>
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
              <CallStatusBadge status={order.callStatus} />
              <OriginBadge origin={order.origin} />
              {isDropship ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                  <Store className="h-3.5 w-3.5 text-indigo-600" />
                  {partner?.shopName || order.whiteLabelShopName || tx("Dropship Partner")}
                </span>
              ) : null}
              {wallet ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
                    walletBadgeStyle(wallet.status),
                  )}
                >
                  <Wallet className="h-3 w-3" />
                  {tx("Wallet:")} {titleCase(wallet.status)}
                </span>
              ) : null}
              {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700 ring-1 ring-inset ring-slate-200/80">
                  <Scale className="h-3 w-3 text-slate-500" />
                  {formatWeight(order.totalWeightGrams)}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-500">
              <span>
                {tx("Placed:")} <strong className="text-slate-700">{placed}</strong>
              </span>
              <span>
                {tx("Channel:")}{" "}
                <strong className="text-slate-700">{titleCase(order.channel || "website")}</strong>
              </span>
              <span>
                {tx("Slip:")}{" "}
                <strong className={order.printedAt ? "text-emerald-700" : "text-slate-500"}>
                  {order.printedAt
                    ? `${tx("Printed")} ${formatDhakaDateTime(order.printedAt)}`
                    : tx("Not printed")}
                </strong>
              </span>
            </div>
          </div>

          {/* Primary Action Cluster */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {needsPricingReview && canWriteOrders ? (
              <button
                type="button"
                disabled={approvingReview}
                onClick={() => {
                  setApproveReviewError(null);
                  setApproveReviewOpen(true);
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50 sm:text-sm"
              >
                <ShieldCheck className="h-4 w-4" />
                {approvingReview ? tx("Approving...") : tx("Approve pricing review")}
              </button>
            ) : null}

            {next.map((status) => {
              const destructive = status === "cancelled" || status === "returned";
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => void changeStatus(status)}
                  className={cn(
                    "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition sm:text-sm",
                    destructive
                      ? "border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
                      : "bg-slate-900 text-white shadow-xs hover:bg-slate-800",
                  )}
                >
                  <span>
                    {status === "confirmed"
                      ? tx("Confirm")
                      : status === "packed"
                        ? tx("Mark packed")
                        : status === "shipped"
                          ? tx("Mark shipped")
                          : status === "delivered"
                            ? tx("Mark delivered")
                            : tx(ADMIN_ORDER_STATUS_LABEL[status])}
                  </span>
                  {!destructive ? <ArrowRight className="h-3.5 w-3.5" /> : null}
                </button>
              );
            })}

            <Link
              href={`/admin/orders/print?ids=${order.id}&kind=both`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 sm:text-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              {order.printedAt ? tx("Reprint") : tx("Print")}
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
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 sm:text-sm"
                title={tx("Delete order")}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {tx("Delete")}
              </button>
            ) : null}
          </div>
        </div>

        <Timeline order={order} />
      </section>

      {/* Main 2-Column Content Grid */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_23rem]">
        {/* Left Primary Workflow Column */}
        <div className="min-w-0 space-y-4">
          {/* 1. Order Items & Packing Card */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-900">{tx("Order Items & Packing")}</h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600">
                  {totalQty} {totalQty === 1 ? tx("unit") : tx("units")}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                {order.couponCode ? (
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    {tx("Coupon:")} {order.couponCode}
                    {order.couponDiscount != null ? ` (−${formatTaka(order.couponDiscount)})` : ""}
                  </span>
                ) : null}
                {order.totalWeightGrams != null && order.totalWeightGrams > 0 ? (
                  <span className="tabular-nums">
                    {tx("Total Weight:")}{" "}
                    <strong className="text-slate-800">{formatWeight(order.totalWeightGrams)}</strong>
                  </span>
                ) : null}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {editable ? (
                <div className="mb-3">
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
                          slug: "",
                          imageSrc: choice.imageSrc,
                          sku: choice.sku,
                          quantity: "1",
                          unitPrice: String(choice.unitPrice),
                          regularPrice: null,
                          totalPercent: null,
                          unitWeightGrams: null,
                          priceEdited: false,
                          selection: [],
                        },
                      ]);
                    }}
                  />
                </div>
              ) : null}

              <ul className="divide-y divide-slate-100">
                {(editable ? drafts : linesFrom(order)).map((line) => {
                  const qtyNum = Number(line.quantity) || 0;
                  const unitNum = Number(line.unitPrice) || 0;
                  const lineTotal = qtyNum * unitNum;
                  const hasDiscount = line.regularPrice != null && line.regularPrice > unitNum;
                  const savings = hasDiscount ? (line.regularPrice! - unitNum) * qtyNum : 0;

                  return (
                    <li key={line.key} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row">
                      <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                        {line.imageSrc ? (
                          <Image src={line.imageSrc} alt="" fill sizes="56px" className="object-cover" />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-slate-300">
                            <Package className="h-5 w-5" />
                          </div>
                        )}
                        <span className="absolute right-1 bottom-1 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                          ×{line.quantity}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            {line.slug ? (
                              <Link
                                href={`/products/${line.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:text-indigo-600"
                              >
                                <span className="truncate">{line.title}</span>
                                <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                              </Link>
                            ) : (
                              <p className="truncate text-sm font-semibold text-slate-900">{line.title}</p>
                            )}

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              {line.sku ? (
                                <button
                                  type="button"
                                  onClick={() => void copyValue(`sku:${line.key}`, line.sku)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-slate-300"
                                  title={tx("Copy SKU")}
                                >
                                  <span>{line.sku}</span>
                                  {copiedKey === `sku:${line.key}` ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3 text-slate-400" />
                                  )}
                                </button>
                              ) : null}
                              {line.unitWeightGrams != null && line.unitWeightGrams > 0 ? (
                                <span className="text-[11px] font-medium tabular-nums text-slate-500">
                                  {tx("Unit weight:")} {formatWeight(line.unitWeightGrams)}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {!editable ? (
                            <div className="text-left sm:text-right shrink-0">
                              <p className="text-sm font-bold tabular-nums text-slate-900">
                                {formatTaka(lineTotal)}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums text-slate-500 sm:justify-end">
                                <span>
                                  {formatTaka(unitNum)} × {qtyNum}
                                </span>
                                {hasDiscount ? (
                                  <span className="line-through text-slate-400">
                                    {formatTaka(line.regularPrice!)}
                                  </span>
                                ) : null}
                              </p>
                            </div>
                          ) : null}
                        </div>

                        {/* Variant Swatches + Discount Badges */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {line.selection.map((choice, idx) => (
                              <span
                                key={`${line.key}:sel:${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {choice.swatch ? (
                                  <span
                                    className="h-2.5 w-2.5 rounded-full border border-slate-300"
                                    style={{ backgroundColor: choice.swatch }}
                                  />
                                ) : null}
                                <span className="text-slate-500">{choice.name}:</span>
                                <span className="font-semibold text-slate-900">{choice.label}</span>
                              </span>
                            ))}
                          </div>

                          {hasDiscount ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700 ring-1 ring-inset ring-emerald-200">
                              {line.totalPercent != null ? `-${line.totalPercent}%` : tx("Discount")}{" "}
                              ({tx("Save")} {formatTaka(savings)})
                            </span>
                          ) : null}
                        </div>

                        {editable ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2 pt-1">
                            <input
                              aria-label={`Quantity for ${line.title}`}
                              value={line.quantity}
                              onChange={(event) =>
                                setDrafts((current) =>
                                  current.map((item) =>
                                    item.key === line.key
                                      ? { ...item, quantity: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                              className={cn(adminFieldClass, "h-8 w-16 text-center text-xs")}
                            />
                            <input
                              aria-label={`Price for ${line.title}`}
                              value={line.unitPrice}
                              onChange={(event) =>
                                setDrafts((current) =>
                                  current.map((item) =>
                                    item.key === line.key
                                      ? { ...item, unitPrice: event.target.value, priceEdited: true }
                                      : item,
                                  ),
                                )
                              }
                              className={cn(adminFieldClass, "h-8 w-24 text-right text-xs")}
                            />
                            <button
                              type="button"
                              className="rounded px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                              onClick={() =>
                                setDrafts((current) => current.filter((item) => item.key !== line.key))
                              }
                            >
                              {tx("Remove")}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {editable ? (
                <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3.5 sm:grid-cols-2">
                  <label className={labelClass}>
                    {tx("Manual Discount")}
                    <input
                      value={discount}
                      onChange={(event) => setDiscount(event.target.value)}
                      className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")}
                    />
                  </label>
                  <label className={labelClass}>
                    {tx("Delivery charge")}
                    <input
                      value={delivery}
                      onChange={(event) => setDelivery(event.target.value)}
                      className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={savingItems}
                    onClick={() => void saveItems()}
                    className="h-9 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 sm:col-span-2"
                  >
                    {savingItems ? tx("Saving…") : tx("Save items")}
                  </button>
                  <p className="text-[11px] font-medium text-slate-500 sm:col-span-2">
                    {tx("Saving sends the lines to the server. Totals and stock come back from that response.")}
                  </p>
                </div>
              ) : (
                <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-400">
                  {tx("Items can be edited only while the order is new.")}
                </p>
              )}
            </div>
          </section>

          {/* 2. Payment & Financial Summary Card */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-900">{tx("Payment & Financial Summary")}</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {isPaymentMethod(order.paymentMethod)
                    ? tx(PAYMENT_METHOD_LABEL[order.paymentMethod])
                    : order.paymentMethod}
                </span>
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </div>

            <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-2">
              {/* Left: Order totals breakdown */}
              <dl className="space-y-2 text-xs sm:text-sm">
                <Info label={tx("Subtotal")} value={formatTaka(order.subtotal)} />
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-medium text-slate-500">
                    {tx("Delivery")}{" "}
                    <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {tx(zoneLabel(order.deliveryZone))}
                    </span>
                  </dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {formatTaka(order.shipping)}
                  </dd>
                </div>
                {order.couponCode || order.couponDiscount ? (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-medium text-slate-500">
                      {tx("Coupon")}{" "}
                      {order.couponCode ? (
                        <span className="font-mono text-xs font-semibold text-indigo-700">
                          ({order.couponCode})
                        </span>
                      ) : null}
                    </dt>
                    <dd className="font-semibold tabular-nums text-emerald-700">
                      −{formatTaka(order.couponDiscount ?? 0)}
                    </dd>
                  </div>
                ) : null}
                <Info
                  label={tx("Manual Discount")}
                  value={order.manualDiscount > 0 ? `−${formatTaka(order.manualDiscount)}` : formatTaka(0)}
                />
                <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
                  <dt>{tx("Order Total")}</dt>
                  <dd className="tabular-nums">{formatTaka(order.total)}</dd>
                </div>
              </dl>

              {/* Right: Collection & COD Due box */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <dl className="space-y-2 text-xs">
                  <Info
                    label={tx("Advance")}
                    value={
                      order.advanceAmount > 0
                        ? `${formatTaka(order.advanceAmount)}${order.advancePercent ? ` (${order.advancePercent}%)` : ""}`
                        : formatTaka(0)
                    }
                  />
                  <Info label={tx("Paid Amount")} value={formatTaka(order.paidAmount)} />
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-medium text-slate-500">{tx("Payment Reference")}</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {order.paymentReference ? (
                        <button
                          type="button"
                          onClick={() => void copyValue("pay_ref", order.paymentReference)}
                          className="hover:text-indigo-600"
                        >
                          {order.paymentReference}
                        </button>
                      ) : (
                        <span className="font-sans text-slate-400">—</span>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
                  <span className="text-xs font-semibold text-slate-600">{tx("Due / COD to Collect")}</span>
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {formatTaka(order.dueAmount)}
                  </span>
                </div>

                {/* Collect Payment Form (preserved 100%) */}
                {order.dueAmount > 0 && order.status !== "cancelled" && order.status !== "returned" ? (
                  <div className="pt-1">
                    {!collectOpen ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCollectAmount(String(order.dueAmount));
                          setCollectOpen(true);
                        }}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b3d39] px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09322f]"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {tx("Collect Payment / Update Paid Amount")}
                      </button>
                    ) : (
                      <div className="space-y-2.5 rounded-xl border border-teal-200/80 bg-white p-3">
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
              </div>
            </div>
          </section>

          {/* 3. Dropshipping, Partner Summary, Wallet Settlement & White-Label Card */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {tx("Dropshipping, Fulfillment & White-Label")}
                </h2>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                    isDropship
                      ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
                      : "bg-slate-100 text-slate-600 ring-slate-200",
                  )}
                >
                  {isDropship ? tx("Partner Dropship Order") : tx("Direct Store Order")}
                </span>
              </div>
              {order.partnerFulfillmentStatus === "pending_partner" ? (
                <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                  {tx("DO NOT PACK · Awaiting Partner")}
                </span>
              ) : null}
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              {/* Partner Summary Object (Backend Enhancement #1) */}
              {partner ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      {partner.shopName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {partner.partnerName}
                        </span>
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                          {partner.partnerPlan} {tx("Plan")}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            partner.kycVerified
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800",
                          )}
                        >
                          {partner.kycVerified ? tx("KYC Verified") : tx("KYC Pending")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        <strong className="text-slate-800">{partner.shopName}</strong>
                        {partner.partnerPhone ? ` · ${partner.partnerPhone}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {partner.partnerPhone ? (
                      <>
                        <a
                          href={`tel:${partner.partnerPhone}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {tx("Call Partner")}
                        </a>
                        <a
                          href={whatsappHref(partner.partnerPhone)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </>
                    ) : null}
                    <Link
                      href={partner.profileUrl}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      {tx("Partner Profile")}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : null}

              {/* Routing Metadata Grid */}
              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
                  <span className="text-[11px] font-medium text-slate-500">{tx("Fulfillment Owner")}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {order.fulfillmentOwner ? titleCase(order.fulfillmentOwner) : tx("Implesia (Default)")}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
                  <span className="text-[11px] font-medium text-slate-500">{tx("Partner Status")}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {order.partnerFulfillmentStatus ? titleCase(order.partnerFulfillmentStatus) : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
                  <span className="text-[11px] font-medium text-slate-500">{tx("Forwarded Source")}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {order.forwardedSource ? titleCase(order.forwardedSource) : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
                  <span className="text-[11px] font-medium text-slate-500">{tx("Sent to Implesia")}</span>
                  <p className="mt-0.5 font-semibold tabular-nums text-slate-900">
                    {order.sentToImplesiaAt ? formatDhakaDateTime(order.sentToImplesiaAt) : "—"}
                  </p>
                </div>
              </div>

              {/* Settlement Split + White-Label Packing Preview */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Wallet Settlement & Profit Split (Backend Enhancement #2) */}
                <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">
                      {tx("Wallet Settlement & Profit Split")}
                    </h3>
                    {wallet ? (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                          walletBadgeStyle(wallet.status),
                        )}
                      >
                        {titleCase(wallet.status)}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-500">
                        {tx("100% Implesia Retail")}
                      </span>
                    )}
                  </div>

                  {isDropship ? (
                    <>
                      <dl className="space-y-1.5">
                        <Info label={tx("Customer Total")} value={formatTaka(order.total)} />
                        <Info
                          label={tx("Wholesale Total")}
                          value={formatTaka(order.dropshipWholesaleTotal ?? 0)}
                        />
                        <Info
                          label={tx("Platform & Packaging Fee")}
                          value={formatTaka(order.dropshipPlatformFee ?? 0)}
                        />
                        <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 font-bold">
                          <dt className="text-slate-900">{tx("Partner Net Profit")}</dt>
                          <dd
                            className={cn(
                              "text-sm tabular-nums",
                              wallet?.status === "clawed_back"
                                ? "text-rose-600 line-through"
                                : "text-emerald-700",
                            )}
                          >
                            {formatTaka(order.dropshipProfitAmount ?? 0)}
                          </dd>
                        </div>
                        <Info
                          label={tx("Implesia Net Receivable")}
                          value={formatTaka(implesiaNetReceivable)}
                        />
                      </dl>

                      {wallet?.unlockAt && wallet.status === "pending" ? (
                        <p className="border-t border-slate-100 pt-2 text-[11px] text-amber-800">
                          {tx("Unlocks at:")} {formatDhakaDateTime(wallet.unlockAt)}
                        </p>
                      ) : null}
                      {wallet?.note ? (
                        <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                          {wallet.note}
                        </p>
                      ) : null}
                      {needsPricingReview && canWriteOrders ? (
                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <span className="font-semibold text-amber-800">
                            {tx("Held for pricing review")}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setApproveReviewError(null);
                              setApproveReviewOpen(true);
                            }}
                            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            {tx("Approve Pricing")}
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className="leading-relaxed text-slate-500">
                      {tx(
                        "Direct Implesia order. Wholesale total, partner profit split, and wallet settlement status automatically appear here for dropship orders.",
                      )}
                    </p>
                  )}
                </div>

                {/* White-Label Packing Slip Sender Identity */}
                <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {tx("Packing Slip Sender Identity")}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                        hasWhiteLabel
                          ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
                          : "bg-white text-slate-600 ring-slate-200",
                      )}
                    >
                      {hasWhiteLabel ? tx("White-Label Active") : tx("Implesia Default")}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 py-1">
                    {order.whiteLabelLogoUrl ? (
                      <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                        <Image
                          src={order.whiteLabelLogoUrl}
                          alt=""
                          fill
                          sizes="40px"
                          className="object-contain p-1"
                        />
                      </div>
                    ) : (
                      <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0b3d39]">
                        {hasWhiteLabel
                          ? (order.whiteLabelShopName || "WL").slice(0, 2).toUpperCase()
                          : "IM"}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {order.whiteLabelShopName || "Implesia Mart"}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {order.whiteLabelShopPhone || tx("Default store hotline")}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-600">
                    {hasWhiteLabel
                      ? tx(
                          "Use partner white-label invoice and sticker only — do NOT attach Implesia Mart branding.",
                        )
                      : tx("Standard Implesia Mart invoice & shipping sticker applies.")}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Activity & Audit Timeline Card (+ Highlighted Return/Cancel Reason ABOVE Activity) */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold text-slate-900">
                {tx("Activity & Audit Timeline")}
              </h2>
              <span className="text-xs font-medium tabular-nums text-slate-500">
                {order.activity.length} {tx("events")}
              </span>
            </div>

            {/* Return / Cancel Reason Highlight (Backend Enhancement #4) */}
            {closure ? (
              <div className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 sm:mx-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-rose-700">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {closure.type === "returned"
                      ? tx("Return Reason")
                      : tx("Cancellation Reason")}
                  </span>
                  {closure.code ? (
                    <span className="font-mono text-[11px] text-rose-700/80">{closure.code}</span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm font-semibold text-rose-950">{closure.label}</p>
                {closure.reportedBy || closure.reportedAt ? (
                  <p className="mt-0.5 text-[11px] font-medium text-rose-800/80">
                    {closure.reportedBy ? `${tx("Reported by")} ${closure.reportedBy}` : ""}
                    {closure.reportedBy && closure.reportedAt ? " · " : ""}
                    {closure.reportedAt ? formatDhakaDateTime(closure.reportedAt) : ""}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="p-4 sm:p-5">
              {order.activity.length === 0 ? (
                <p className="text-sm italic text-slate-500">{tx("No activity yet.")}</p>
              ) : (
                <ol className="relative ml-2 space-y-4 border-l border-slate-200">
                  {order.activity.map((entry) => {
                    const details = Object.entries(entry.detail ?? {}).filter(
                      ([, val]) =>
                        typeof val === "string" ||
                        typeof val === "number" ||
                        typeof val === "boolean",
                    );
                    const dotColor =
                      entry.action === "courier_booked"
                        ? "bg-emerald-500"
                        : entry.action === "return_requested"
                          ? "bg-rose-500"
                          : entry.action === "status_changed"
                            ? "bg-indigo-500"
                            : "bg-slate-400";
                    return (
                      <li key={entry.id} className="relative pl-5">
                        <span
                          className={cn(
                            "absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white",
                            dotColor,
                          )}
                        />
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">{entry.summary}</p>
                          <span className="text-[11px] font-medium tabular-nums text-slate-500">
                            {formatDhakaDateTime(entry.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {entry.actorName || tx("Customer / System")}
                          {entry.action ? (
                            <>
                              {" · "}
                              <span className="font-mono text-[11px] text-slate-400">
                                {entry.action}
                              </span>
                            </>
                          ) : null}
                        </p>
                        {details.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {details.slice(0, 6).map(([k, v]) => (
                              <span
                                key={k}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600"
                              >
                                <span className="text-slate-400">{k}:</span>
                                <span className="font-mono font-medium text-slate-800">
                                  {String(v)}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>
        </div>

        {/* Right Ops Sidebar Column */}
        <aside className="min-w-0 space-y-4">
          {/* 1. Steadfast Courier Card (100% preserved) */}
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

          {/* 2. Courier Fraud & Success Ratio Summary (Backend Enhancement #3) + Live Risk Badge */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {tx("Courier Fraud & Risk Check")}
                </h2>
                <p className="text-[11px] text-slate-500">{tx("Cross-courier delivery ratio (F1)")}</p>
              </div>
              {courierRisk ? (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                    riskToneClass(courierRisk.riskLevel).pill,
                  )}
                >
                  {titleCase(courierRisk.riskLevel)} {tx("Risk")}
                </span>
              ) : null}
            </div>

            {courierRisk ? (
              <div className="mt-3 space-y-3">
                <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      {tx("Overall Success Rate")}
                    </span>
                    <span
                      className={cn(
                        "text-base font-bold tabular-nums",
                        riskToneClass(courierRisk.riskLevel).text,
                      )}
                    >
                      {courierRisk.overallSuccessRate != null
                        ? `${courierRisk.overallSuccessRate}%`
                        : "—"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn("h-full rounded-full", riskToneClass(courierRisk.riskLevel).bar)}
                      style={{ width: `${Math.min(100, Math.max(0, courierRisk.overallSuccessRate ?? 0))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-slate-600">
                    <span>
                      {tx("Total:")} <strong>{courierRisk.totalParcels}</strong>
                    </span>
                    <span className="text-emerald-700">
                      {tx("Delivered:")} <strong>{courierRisk.deliveredParcels}</strong>
                    </span>
                    <span className="text-rose-700">
                      {tx("Cancelled:")} <strong>{courierRisk.cancelledParcels}</strong>
                    </span>
                  </div>
                </div>

                {courierRisk.providers.length > 0 ? (
                  <div className="space-y-1.5">
                    {courierRisk.providers.map((prov) => (
                      <div
                        key={prov.name}
                        className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/50 px-2.5 py-1.5 text-xs tabular-nums"
                      >
                        <span className="font-semibold text-slate-800">{prov.name}</span>
                        <div className="flex items-center gap-2.5">
                          <span className="font-medium text-emerald-700">{prov.delivered}✓</span>
                          <span className="font-medium text-rose-600">{prov.cancelled}✕</span>
                          <span className="w-10 text-right font-bold text-slate-900">
                            {prov.successRate != null ? `${Math.round(prov.successRate)}%` : "—"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {courierRisk.checkedAt ? (
                  <p className="text-[11px] text-slate-400">
                    {tx("Cached:")} {formatDhakaDateTime(courierRisk.checkedAt)}
                    {courierRisk.stale ? ` (${tx("Stale")})` : ""}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Live lookup + Full Report link preserved */}
            <CustomerRiskBadge phone={order.phone} />
          </section>

          {/* 3. Customer & Delivery Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">{tx("Customer & Delivery")}</h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  order.anonymous
                    ? "bg-slate-100 text-slate-600"
                    : "bg-emerald-50 text-emerald-700",
                )}
              >
                <UserCheck className="h-3 w-3" />
                {order.anonymous ? tx("Guest") : tx("Registered")}
              </span>
            </div>

            <div className="mt-3 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{order.customerName}</p>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-700">
                    {order.phone}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${order.phone}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Phone className="h-3 w-3" />
                      {tx("Call")}
                    </a>
                    <a
                      href={whatsappHref(order.phone)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3 w-3" />
                      WA
                    </a>
                    <button
                      type="button"
                      onClick={() => void copyValue("phone", order.phone)}
                      className="inline-flex h-7 items-center rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      {copiedKey === "phone" ? tx("Copied") : tx("Copy")}
                    </button>
                  </div>
                </div>
                {order.email ? (
                  <p className="mt-1 text-xs font-medium text-slate-500">{order.email}</p>
                ) : null}
                {order.customerHistory ? (
                  <div className="mt-2">
                    <HistoryBadge history={order.customerHistory} />
                  </div>
                ) : null}
              </div>

              <label className={cn(labelClass, "border-t border-slate-100 pt-3")} htmlFor="call-status">
                {tx("Call status")}
                <select
                  id="call-status"
                  value={order.callStatus}
                  onChange={(event) => void saveCall(event.target.value as CallStatus)}
                  className={cn(adminFieldClass, "mt-1.5 h-9 text-sm font-medium")}
                >
                  {CALL_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {tx(CALL_STATUS_LABEL[status])}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {tx("Shipping Address")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {tx(zoneLabel(order.deliveryZone))}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void copyValue(
                          "address",
                          `${order.address}, ${order.area}, ${order.district}`,
                        )
                      }
                      className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      {copiedKey === "address" ? tx("Copied") : tx("Copy")}
                    </button>
                  </div>
                </div>
                <p className="text-sm font-medium leading-relaxed text-slate-800">{order.address}</p>
                <p className="text-xs font-medium text-slate-500">
                  {order.area}, {order.district}
                </p>
              </div>
            </div>
          </section>

          {/* 4. Manual Courier Override Card (preserved) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-5">
            <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
              {tx("Manual Courier Details")}
            </h2>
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
                  {COURIERS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  <option value="__other__">{tx("Other")}</option>
                </select>
              </label>
              {customCourier ? (
                <input
                  aria-label={tx("Courier name")}
                  value={courier}
                  onChange={(event) => setCourier(event.target.value)}
                  placeholder={tx("Enter custom courier name")}
                  className={cn(adminFieldClass, "h-9 text-sm")}
                />
              ) : null}
              <label className={labelClass} htmlFor="tracking-number">
                {tx("Tracking / consignment ID")}
                <input
                  id="tracking-number"
                  value={tracking}
                  onChange={(event) => setTracking(event.target.value)}
                  placeholder={tx("e.g. 123456789")}
                  className={cn(adminFieldClass, "mt-1.5 h-9 text-sm")}
                />
              </label>
              <button
                type="button"
                onClick={() => void saveShipment()}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
              >
                {tx("Save Courier")}
              </button>
            </div>
          </section>

          {/* 5. Order Notes Card (preserved) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-5">
            <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
              {tx("Notes")}
            </h2>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder={tx("Add a note about this order...")}
              className={cn(adminFieldClass, "mt-3 h-auto py-2 text-sm leading-relaxed")}
            />
            <button
              type="button"
              onClick={() => void saveNotes()}
              className="mt-3 h-9 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              {tx("Save Note")}
            </button>
          </section>

          {/* 6. Technical & Analytics Metadata (Collapsible) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <button
              type="button"
              onClick={() => setTechOpen((open) => !open)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              <span>{tx("Technical & Analytics Metadata")}</span>
              {techOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {techOpen ? (
              <dl className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Order UUID</dt>
                  <dd className="truncate font-mono text-[11px] text-slate-700">
                    <button
                      type="button"
                      onClick={() => void copyValue("uuid", order.id)}
                      className="hover:text-indigo-600"
                    >
                      {copiedKey === "uuid" ? tx("Copied") : order.id}
                    </button>
                  </dd>
                </div>
                <Info label="Analytics Event ID" value={order.analyticsEventId || "—"} mono />
                <Info label="Source / Origin" value={`${order.source} / ${order.origin}`} mono />
                <Info
                  label="Delivered At"
                  value={order.deliveredAt ? formatDhakaDateTime(order.deliveredAt) : "—"}
                />
                <Info
                  label="Returned At"
                  value={order.returnedAt ? formatDhakaDateTime(order.returnedAt) : "—"}
                />
              </dl>
            ) : (
              <p className="mt-1.5 truncate font-mono text-[11px] text-slate-400">
                {order.analyticsEventId || order.number} · {order.id.slice(0, 8)}…
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* Approve Pricing Review Confirmation Modal */}
      {approveReviewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-pricing-review-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 id="approve-pricing-review-title" className="text-base font-semibold text-slate-900">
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
                    setNotice(
                      tx("Pricing review approved. The partner can now forward this order."),
                    );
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

      {/* Cancel / Return Reason Modal */}
      {closeModalStatus ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              {tx("Mark")} {order.number} {tx("as")}{" "}
              {tx(ADMIN_ORDER_STATUS_LABEL[closeModalStatus])}?
            </h2>
            <p className="mt-1.5 text-xs text-slate-600">
              {tx("Stock goes back automatically. Record a brief reason so the team sees why above the activity timeline.")}
            </p>
            <label className="mt-3 block text-xs font-semibold text-slate-700">
              {closeModalStatus === "returned" ? tx("Return Reason") : tx("Cancellation Reason")} (
              {tx("optional")})
              <textarea
                rows={3}
                value={closeReason}
                onChange={(event) => setCloseReason(event.target.value)}
                maxLength={300}
                placeholder={
                  closeModalStatus === "returned"
                    ? tx("e.g. Customer refused COD parcel on delivery")
                    : tx("e.g. Phone switched off during confirmation call")
                }
                className={cn(adminFieldClass, "mt-1.5 h-auto py-2 text-xs")}
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={submittingClose}
                onClick={() => setCloseModalStatus(null)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Keep Open")}
              </button>
              <button
                type="button"
                disabled={submittingClose}
                onClick={() => void confirmCloseWithReason()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {submittingClose
                  ? tx("Saving…")
                  : `${tx("Confirm")} ${tx(ADMIN_ORDER_STATUS_LABEL[closeModalStatus])}`}
              </button>
            </div>
          </div>
        </div>
      ) : null}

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
  const currentIdx = FLOW.indexOf(order.status);

  if (closed) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
          <ShieldAlert className="h-3.5 w-3.5" />
          {tx("Order")} {tx(ADMIN_ORDER_STATUS_LABEL[order.status])}
          {order.closureReason ? ` — ${order.closureReason.label}` : ""}
        </span>
        {order.returnedAt ? (
          <span className="tabular-nums text-slate-500">
            {tx("Returned:")} {formatDhakaDateTime(order.returnedAt)}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <ol className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-3.5 pb-1">
      {FLOW.map((step, index) => {
        const done = index < currentIdx;
        const active = index === currentIdx;
        return (
          <li
            key={step}
            className={cn("flex min-w-0 items-center", index < FLOW.length - 1 && "flex-1")}
          >
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full border text-[11px] font-bold",
                  done
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : active
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-400",
                )}
              >
                {done ? <Check className="h-3 w-3" /> : index + 1}
              </span>
              <span
                className={cn(
                  "text-xs whitespace-nowrap",
                  active
                    ? "font-semibold text-slate-900"
                    : done
                      ? "font-medium text-slate-700"
                      : "text-slate-400",
                )}
              >
                {step === "new" ? tx("Placed") : tx(ADMIN_ORDER_STATUS_LABEL[step])}
              </span>
            </div>
            {index < FLOW.length - 1 ? (
              <div
                className={cn(
                  "mx-2 h-0.5 min-w-4 flex-1 rounded-full",
                  done ? "bg-emerald-500" : "bg-slate-200",
                )}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function Info({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd
        className={cn(
          "font-semibold tabular-nums text-slate-900",
          mono && "font-mono text-[11px]",
        )}
      >
        {value}
      </dd>
    </div>
  );
}