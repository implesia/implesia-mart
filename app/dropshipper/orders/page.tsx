"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  getDropshipOrderDetail,
  getDropshipOrderTracking,
  listDropshipOrders,
  type DropshipOrderDetail,
  type DropshipOrderSummary,
  type DropshipOrderTracking,
} from "@/lib/mart-api/dropshipper";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "returned", label: "Returned" },
];

function MyOrdersContent() {
  const searchParams = useSearchParams();
  const createdBanner = searchParams.get("created");

  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<DropshipOrderSummary[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [trackingModal, setTrackingModal] = useState<DropshipOrderTracking | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<DropshipOrderDetail | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await listDropshipOrders({
          status: status || undefined,
          q: q || undefined,
          page,
          pageSize: 20,
        });
        if (!active) return;
        setItems(res.items);
        setPages(res.pages);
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
  }, [page, q, status]);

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">My Dropship Orders</h1>
          <p className="text-xs text-slate-500">
            Track Steadfast parcel progress, T+3 profit maturity, and white-label invoices.
          </p>
        </div>
        <Link
          href="/dropshipper/orders/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
        >
          <MaterialIcon name="add" className="text-[16px]" />
          New Order
        </Link>
      </div>

      {createdBanner ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
          Order #{createdBanner} placed successfully! Our fulfillment team has been notified.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => {
                setStatus(t.value);
                setPage(1);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                status === t.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70",
              )}
            >
              {t.label}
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
            placeholder="Search order #, phone, buyer..."
            className="w-52 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Search
          </button>
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">Order #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5 text-right">COD Total</th>
                <th className="px-4 py-2.5 text-right">Profit</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                    Loading orders...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-500">
                    No orders found.
                  </td>
                </tr>
              ) : (
                items.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <p className="font-mono text-xs font-bold text-slate-900">{order.number}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDhakaDateTime(order.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-xs font-semibold text-slate-800">{order.customerName}</p>
                      <p className="text-[11px] text-slate-500">
                        {order.phone} · {order.district}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-semibold tabular-nums text-slate-800">
                      {formatTaka(order.customerTotal)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <p className="text-xs font-bold tabular-nums text-emerald-700">
                        +{formatTaka(order.profitAmount)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {order.status === "delivered"
                          ? "Credited (T+3)"
                          : order.status === "returned"
                            ? "RTO Deducted"
                            : "Estimated"}
                      </p>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={modalLoading}
                          onClick={() => void openTracking(order.number)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Track
                        </button>
                        <button
                          type="button"
                          disabled={modalLoading}
                          onClick={() => void openInvoice(order.number)}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Invoice
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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
              Prev
            </button>
            <span className="text-xs text-slate-600">
              Page {page} of {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold disabled:opacity-40"
            >
              Next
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
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Live Tracking · {trackingModal.orderNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Courier: {trackingModal.courierName || "Not dispatched yet"}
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
                No courier tracking events yet. Current order status:{" "}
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
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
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
                    {invoiceModal.whiteLabelShopName || "Partner Shop"}
                  </p>
                  {invoiceModal.whiteLabelShopPhone ? (
                    <p className="text-[11px] text-slate-500">
                      Helpline: {invoiceModal.whiteLabelShopPhone}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold uppercase text-slate-400">White-Label Invoice</p>
                <p className="font-mono font-bold text-slate-900">{invoiceModal.number}</p>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 space-y-0.5">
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
                  <th className="py-1">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Price</th>
                  <th className="py-1 text-right">Total</th>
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
                <span className="text-slate-500">Subtotal</span>
                <span className="tabular-nums">{formatTaka(invoiceModal.customerSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Delivery</span>
                <span className="tabular-nums">{formatTaka(invoiceModal.shipping)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900">
                <span>COD Total</span>
                <span className="tabular-nums">{formatTaka(invoiceModal.customerTotal)}</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setInvoiceModal(null)}
                className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function DropshipperOrdersPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Orders...</div>}
    >
      <MyOrdersContent />
    </Suspense>
  );
}
