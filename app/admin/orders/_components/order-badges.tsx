"use client";

import {
  CALL_STATUS_LABEL,
  DUPLICATE_ORDER_WARNING,
  ORIGIN_LABEL,
  PAYMENT_STATUS_LABEL,
  type CallStatus,
  type CustomerHistoryCounts,
  type OrderOrigin,
  type PaymentStatus,
} from "@/lib/admin/orders-desk";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export function OriginBadge({ origin }: { origin: OrderOrigin }) {
  const { tx } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        origin === "offline" ? "bg-amber-50 text-amber-900" : "bg-neutral-100 text-neutral-700",
      )}
    >
      {tx(ORIGIN_LABEL[origin])}
    </span>
  );
}

export function CallStatusBadge({ status }: { status: CallStatus }) {
  const { tx } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        status === "fake"
          ? "bg-red-50 text-red-700"
          : status === "confirmed"
            ? "bg-emerald-50 text-emerald-800"
            : status === "no_answer"
              ? "bg-amber-50 text-amber-900"
              : "bg-neutral-100 text-neutral-700",
      )}
    >
      {tx(CALL_STATUS_LABEL[status])}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { tx } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        status === "paid"
          ? "bg-emerald-50 text-emerald-800"
          : status === "partial"
            ? "bg-amber-50 text-amber-900"
            : "bg-neutral-100 text-neutral-700",
      )}
    >
      {tx(PAYMENT_STATUS_LABEL[status])}
    </span>
  );
}

export function HistoryBadge({ history }: { history: CustomerHistoryCounts }) {
  const { tx } = useI18n();
  const orders = history.totalOrders === 1 ? tx("order") : tx("orders");
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        history.returnedCancelled > 0 ? "bg-amber-50 text-amber-950" : "bg-neutral-100 text-neutral-700",
      )}
    >
      {history.totalOrders} {orders} · {history.delivered} {tx("delivered")} · {history.returnedCancelled} {tx("returned/cancelled")}
    </span>
  );
}

export function DuplicateWarning() {
  const { tx } = useI18n();
  return (
    <p role="status" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950 ring-1 ring-amber-200">
      {tx(DUPLICATE_ORDER_WARNING)}
    </p>
  );
}
