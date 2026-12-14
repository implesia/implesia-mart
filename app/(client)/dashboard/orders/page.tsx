"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  cancelCustomerOrder,
  createCustomerReturnRequest,
  getCustomerOrderDetail,
  getCustomerOrders,
  listCustomerReturnRequests,
  reorderCustomerOrder,
  uploadCustomerReturnPhoto,
  type CustomerOrderDetail,
  type CustomerOrderSummary,
  type CustomerReturnRequestItem,
} from "@/lib/mart-api/customer";
import {
  CUSTOMER_ORDER_REALTIME_EVENTS,
  isCustomerOrderNotificationEvent,
} from "@/lib/realtime/order-sync";
import { useDebouncedRealtimeRefresh } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import { formatCartMoney } from "../../_lib/cart-shared";
import { useCart } from "../../_providers/cart-provider";
import { useCustomerAuth } from "../../_providers/customer-auth-provider";
import { useSiteContact } from "../../_providers/site-contact-provider";
import {
  DashboardCard,
  DashboardOrderStatusBadge,
  formatBanglaDate,
} from "../_components/dashboard-ui";
import { printCustomerInvoice } from "./_components/customer-invoice";
import { useI18n } from "@/lib/i18n/provider";

type FilterTab = "all" | "running" | "delivered" | "cancelled";

const TABS: { id: FilterTab; label: string; icon: string }[] = [
  { id: "all", label: "সকল অর্ডার", icon: "view_list" },
  { id: "running", label: "রানিং অর্ডার", icon: "local_shipping" },
  { id: "delivered", label: "ডেলিভার্ড", icon: "check_circle" },
  { id: "cancelled", label: "বাতিল", icon: "cancel" },
];

function paymentMethodLabel(method: string): string {
  const norm = method.toLowerCase();
  if (norm === "cod") return "ক্যাশ অন ডেলিভারি (COD)";
  if (norm === "bangla_qr") return "Bangla QR (অনলাইন)";
  if (norm === "bkash") return "bKash";
  if (norm === "nagad") return "Nagad";
  if (norm === "card") return "কার্ড পেমেন্ট";
  if (norm === "cash") return "নগদ (Cash)";
  if (norm === "due") return "বাকি (Due)";
  return method.toUpperCase();
}

function OrdersContent() {
  const { tx } = useI18n();
  const searchParams = useSearchParams();
  const initialOrderQuery = searchParams.get("order")?.trim() ?? "";
  const { customer } = useCustomerAuth();
  const siteContact = useSiteContact();
  const { addItem, openCart } = useCart();

  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);
  const [returnsByOrder, setReturnsByOrder] = useState<
    Record<string, CustomerReturnRequestItem>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");

  const [cancelOrderNum, setCancelOrderNum] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const [returnOrderNum, setReturnOrderNum] = useState<string | null>(null);
  const [returnType, setReturnType] = useState<"return" | "replacement">("return");
  const [returnReason, setReturnReason] = useState("");
  const [returnPhotos, setReturnPhotos] = useState<
    Array<{ token: string; previewUrl: string }>
  >([]);
  const [returnUploading, setReturnUploading] = useState(false);
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [reorderingNum, setReorderingNum] = useState<string | null>(null);

  const [modalOrderNumber, setModalOrderNumber] = useState<string | null>(
    initialOrderQuery || null,
  );
  const [detail, setDetail] = useState<CustomerOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);
  const modalOrderNumRef = useRef<string | null>(modalOrderNumber);

  useEffect(() => {
    modalOrderNumRef.current = modalOrderNumber;
  }, [modalOrderNumber]);

  useEffect(() => {
    let cancelled = false;
    const silent = refreshTick > 0;
    async function load() {
      try {
        const [data, returnsList] = await Promise.all([
          getCustomerOrders({ page: 1, pageSize: 50 }),
          listCustomerReturnRequests().catch(() => [] as CustomerReturnRequestItem[]),
        ]);
        if (cancelled) return;
        setOrders(data.items);
        setError(null);
        const byOrder: Record<string, CustomerReturnRequestItem> = {};
        for (const r of returnsList) {
          if (!byOrder[r.orderNumber]) byOrder[r.orderNumber] = r;
        }
        setReturnsByOrder(byOrder);

        // If an order detail modal is currently open, silently sync its status & actions too.
        const openOrderNum = modalOrderNumRef.current;
        if (silent && openOrderNum) {
          void getCustomerOrderDetail(openOrderNum)
            .then((freshDetail) => {
              if (!cancelled && modalOrderNumRef.current === openOrderNum) {
                setDetail(freshDetail);
              }
            })
            .catch(() => undefined);
        }
      } catch (e) {
        if (cancelled) return;
        if (!silent) {
          setError(
            e instanceof Error ? e.message : "অর্ডারের তালিকা লোড করা যায়নি",
          );
        }
      } finally {
        if (!cancelled && !silent) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  useDebouncedRealtimeRefresh(
    "customer",
    CUSTOMER_ORDER_REALTIME_EVENTS,
    () => {
      setRefreshTick((n) => n + 1);
    },
    {
      enabled: Boolean(customer),
      delayMs: 250,
      filter: isCustomerOrderNotificationEvent,
    },
  );

  async function handleSelfCancelSubmit() {
    if (!cancelOrderNum || cancelReason.trim().length < 3) return;
    setCancelSubmitting(true);
    setActionFeedback(null);
    try {
      const res = await cancelCustomerOrder(cancelOrderNum, cancelReason.trim());
      setOrders((prev) =>
        prev.map((o) =>
          o.number === cancelOrderNum ? { ...o, status: res.status } : o,
        ),
      );
      setActionFeedback({
        kind: "success",
        text: `${tx("অর্ডার বাতিল করা হয়েছে")} (#${cancelOrderNum})`,
      });
      setCancelOrderNum(null);
      setCancelReason("");
    } catch (e) {
      setActionFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : tx("অর্ডার বাতিল করা যায়নি।"),
      });
    } finally {
      setCancelSubmitting(false);
    }
  }

  async function handleReturnPhotoSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    setReturnUploading(true);
    setActionFeedback(null);
    try {
      const next: Array<{ token: string; previewUrl: string }> = [...returnPhotos];
      for (const file of Array.from(files).slice(0, 4 - next.length)) {
        const up = await uploadCustomerReturnPhoto(file);
        next.push({ token: up.uploadToken, previewUrl: up.previewUrl });
      }
      setReturnPhotos(next);
    } catch (e) {
      setActionFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : tx("ছবি আপলোড করা যায়নি।"),
      });
    } finally {
      setReturnUploading(false);
    }
  }

  async function handleReturnSubmit() {
    if (!returnOrderNum || returnReason.trim().length < 5) return;
    setReturnSubmitting(true);
    setActionFeedback(null);
    try {
      const created = await createCustomerReturnRequest(returnOrderNum, {
        requestType: returnType,
        reason: returnReason.trim(),
        photoTokens: returnPhotos.map((p) => p.token),
      });
      setReturnsByOrder((prev) => ({ ...prev, [returnOrderNum]: created }));
      setActionFeedback({
        kind: "success",
        text: `${tx("রিটার্ন/রিপ্লেসমেন্ট অনুরোধ জমা হয়েছে")} (#${returnOrderNum})`,
      });
      setReturnOrderNum(null);
      setReturnReason("");
      setReturnPhotos([]);
      setReturnType("return");
    } catch (e) {
      setActionFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : tx("অনুরোধ জমা দেওয়া যায়নি।"),
      });
    } finally {
      setReturnSubmitting(false);
    }
  }

  async function handleReorder(orderNumber: string) {
    setReorderingNum(orderNumber);
    setActionFeedback(null);
    try {
      const res = await reorderCustomerOrder(orderNumber);
      let synced = 0;
      for (const item of res.items) {
        if (item.added && item.slug) {
          const ok = await addItem(item.slug, item.quantity, {
            variantId: item.variantId,
            openDrawer: false,
          });
          if (ok) synced += 1;
        }
      }
      if (synced > 0) {
        openCart();
      }
      if (res.addedCount > 0 && res.skippedCount > 0) {
        setActionFeedback({
          kind: "success",
          text: `${res.addedCount} ${tx("টি পণ্য কার্টে যোগ হয়েছে")}, ${res.skippedCount} ${tx("টি স্টক না থাকায় বাদ পড়েছে")}`,
        });
      } else if (res.addedCount > 0) {
        setActionFeedback({
          kind: "success",
          text: `${res.addedCount} ${tx("টি পণ্য বর্তমান দামে কার্টে যোগ হয়েছে")}`,
        });
      } else {
        setActionFeedback({
          kind: "error",
          text: tx("এই অর্ডারের কোনো পণ্য বর্তমানে স্টকে নেই।"),
        });
      }
    } catch (e) {
      setActionFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : tx("পুনরায় কার্টে যোগ করা যায়নি।"),
      });
    } finally {
      setReorderingNum(null);
    }
  }

  const fetchOrderDetail = useCallback(async (orderNumber: string) => {
    setDetailLoading(true);
    setDetailError(null);
    setDetail(null);
    try {
      const data = await getCustomerOrderDetail(orderNumber);
      setDetail(data);
    } catch (e) {
      setDetailError(
        e instanceof Error ? e.message : "অর্ডারের বিস্তারিত লোড করা যায়নি।",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!modalOrderNumber) return;
    let cancelled = false;
    void (async () => {
      setDetailLoading(true);
      setDetailError(null);
      setDetail(null);
      try {
        const data = await getCustomerOrderDetail(modalOrderNumber);
        if (!cancelled) setDetail(data);
      } catch (e) {
        if (!cancelled) {
          setDetailError(
            e instanceof Error ? e.message : "অর্ডারের বিস্তারিত লোড করা যায়নি।",
          );
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [modalOrderNumber]);

  useEffect(() => {
    if (!modalOrderNumber) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOrderNumber(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalOrderNumber]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      const st = order.status.toLowerCase();
      if (
        activeTab === "running" &&
        !["new", "confirmed", "packed", "shipped"].includes(st)
      ) {
        return false;
      }
      if (activeTab === "delivered" && st !== "delivered") return false;
      if (activeTab === "cancelled" && !["cancelled", "returned"].includes(st)) {
        return false;
      }
      if (q) {
        const matchNumber = order.number.toLowerCase().includes(q);
        const matchTitle = (order.firstItemTitle || "").toLowerCase().includes(q);
        if (!matchNumber && !matchTitle) return false;
      }
      return true;
    });
  }, [orders, activeTab, search]);

  return (
    <div className="space-y-5">
      {/* Filter & Search Header */}
      <DashboardCard>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-neutral-950 sm:text-xl dark:text-white">
              {tx("আমার অর্ডারসমূহ")}
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {tx("আপনার সমস্ত কেনাকাটা, বিস্তারিত রসিদ ও ডেলিভারি স্ট্যাটাস দেখুন")}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[17px] text-neutral-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tx("অর্ডার নং বা পণ্য খুঁজুন...")}
                className="h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50/70 pr-3 pl-9 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-emerald-500 focus:bg-white sm:w-52 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:bg-[#131c1b]"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-neutral-200/90 bg-neutral-100/70 p-1 dark:border-white/10 dark:bg-[#0e1514]">
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                      active
                        ? "bg-white text-emerald-800 shadow-xs dark:bg-white/10 dark:text-white"
                        : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white",
                    )}
                  >
                    <MaterialIcon name={tab.icon} className="text-[15px]" />
                    <span>{tx(tab.label)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </DashboardCard>

      {/* Feedback Banner */}
      {actionFeedback ? (
        <div
          className={cn(
            "rounded-2xl border px-4 py-3 text-xs font-medium",
            actionFeedback.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-200",
          )}
        >
          {actionFeedback.text}
        </div>
      ) : null}

      {/* Orders List */}
      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-xs text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      ) : loading ? (
        <DashboardCard className="py-12 text-center text-xs text-neutral-500">
          <div className="mx-auto size-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="mt-3">{tx("অর্ডার লোড হচ্ছে...")}</p>
        </DashboardCard>
      ) : filteredOrders.length === 0 ? (
        <DashboardCard className="py-12 text-center">
          <MaterialIcon name="inbox" className="text-[36px] text-neutral-400" />
          <h3 className="mt-2 text-sm font-bold text-neutral-900 dark:text-white">
            {tx("কোনো অর্ডার পাওয়া যায়নি")}
          </h3>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {activeTab === "all" && !search.trim()
              ? tx("আপনি এখনও কোনো অর্ডার করেননি।")
              : tx("এই ফিল্টারে বর্তমানে কোনো অর্ডার নেই।")}
          </p>
          <Link
            href="/products"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            <MaterialIcon name="storefront" className="text-[16px]" />
            <span>{tx("শপিং শুরু করুন")}</span>
          </Link>
        </DashboardCard>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const existingReturn = returnsByOrder[order.number];
            const st = order.status.toLowerCase();
            return (
            <div
              key={order.id}
              className="overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-shadow hover:shadow-md dark:border-white/10 dark:bg-[#131c1b]"
            >
              {/* Order Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50/70 px-5 py-3 text-xs dark:border-white/10 dark:bg-white/[0.02]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-neutral-950 dark:text-white">
                    #{order.number}
                  </span>
                  <span className="text-neutral-300 dark:text-neutral-600">•</span>
                  <span className="text-neutral-500 dark:text-neutral-400">
                    {formatBanglaDate(order.createdAt, true)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {existingReturn ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                      <MaterialIcon name="assignment_return" className="text-[13px]" />
                      <span>
                        {existingReturn.requestType === "replacement"
                          ? tx("রিপ্লেসমেন্ট")
                          : tx("রিটার্ন")}
                        : {existingReturn.status}
                      </span>
                    </span>
                  ) : null}
                  <DashboardOrderStatusBadge status={order.status} />
                </div>
              </div>

              {/* Order Body */}
              <div className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5">
                    {order.firstItemImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={order.firstItemImage}
                        alt=""
                        className="size-14 shrink-0 rounded-xl object-cover ring-1 ring-neutral-200/80 dark:ring-white/10"
                      />
                    ) : (
                      <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-500 dark:bg-white/5">
                        <MaterialIcon name="inventory_2" className="text-[24px]" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-neutral-900 dark:text-white">
                        {order.firstItemTitle || `অর্ডার #${order.number}`}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{tx("মোট")} {order.itemsCount}{tx("টি আইটেম")}</span>
                        <span>•</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {tx(paymentMethodLabel(order.paymentMethod || "cod"))}
                        </span>
                      </div>
                      {order.courierName ? (
                        <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                          {tx("কুরিয়ার:")} <strong>{order.courierName}</strong>
                          {order.trackingNumber
                            ? ` (ট্র্যাকিং: ${order.trackingNumber})`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-0.5 sm:items-end">
                    <p className="text-[11px] text-neutral-400">{tx("সর্বমোট বিল")}</p>
                    <p className="text-lg font-extrabold tabular-nums text-neutral-950 sm:text-xl dark:text-white">
                      {formatCartMoney(order.total)}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 pt-3.5 dark:border-white/5">
                  <button
                    type="button"
                    disabled={reorderingNum === order.number}
                    onClick={() => void handleReorder(order.number)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300"
                  >
                    <MaterialIcon name="shopping_cart_checkout" className="text-[15px]" />
                    <span>
                      {reorderingNum === order.number
                        ? tx("যোগ হচ্ছে...")
                        : tx("আবার কিনুন")}
                    </span>
                  </button>

                  {st === "new" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelOrderNum(order.number);
                        setCancelReason("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
                    >
                      <MaterialIcon name="cancel" className="text-[15px]" />
                      <span>{tx("অর্ডার বাতিল")}</span>
                    </button>
                  ) : null}

                  {st === "delivered" && !existingReturn ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReturnOrderNum(order.number);
                        setReturnType("return");
                        setReturnReason("");
                        setReturnPhotos([]);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <MaterialIcon name="assignment_return" className="text-[15px]" />
                      <span>{tx("রিটার্ন / রিপ্লেসমেন্ট")}</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setModalOrderNumber(order.number)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-white/5 dark:text-neutral-200 dark:hover:bg-white/10"
                  >
                    <MaterialIcon
                      name="receipt_long"
                      className="text-[16px] text-neutral-500"
                    />
                    <span>{tx("রসিদ / বিবরণ")}</span>
                  </button>

                  <Link
                    href={`/dashboard/tracking?order=${encodeURIComponent(order.number)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800"
                  >
                    <MaterialIcon name="local_shipping" className="text-[16px]" />
                    <span>{tx("ট্র্যাকিং দেখুন")}</span>
                  </Link>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Full Order Detail & Printable Receipt Modal */}
      {modalOrderNumber ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`অর্ডার বিবরণ ${modalOrderNumber}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setModalOrderNumber(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs animate-in fade-in sm:p-5"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131c1b]">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50/70 px-5 py-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <MaterialIcon name="receipt_long" className="text-[20px]" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-neutral-950 sm:text-base dark:text-white">
                      {tx("অর্ডার রসিদ #")}{modalOrderNumber}
                    </h2>
                    {detail ? (
                      <DashboardOrderStatusBadge status={detail.status} />
                    ) : null}
                  </div>
                  {detail ? (
                    <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                      {tx("অর্ডার তারিখ:")} {formatBanglaDate(detail.createdAt, true)}
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOrderNumber(null)}
                aria-label={tx("বন্ধ করুন")}
                className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-xs text-neutral-500">
                  <div className="size-7 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
                  <p className="mt-3">{tx("অর্ডারের বিস্তারিত লোড হচ্ছে...")}</p>
                </div>
              ) : detailError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
                  <p>{detailError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchOrderDetail(modalOrderNumber)}
                    className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    {tx("আবার চেষ্টা করুন")}
                  </button>
                </div>
              ) : detail ? (
                <div className="space-y-5 text-xs">
                  {/* Delivery Address & Courier Info */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                        <MaterialIcon name="place" className="text-[15px] text-emerald-600" />
                        <span>{tx("ডেলিভারি ঠিকানা")}</span>
                      </p>
                      <p className="mt-2 font-bold text-neutral-950 dark:text-white">
                        {detail.customerName}
                      </p>
                      <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">
                        {detail.phone}
                      </p>
                      <p className="mt-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {[detail.address, detail.area, detail.district]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                        <MaterialIcon name="local_shipping" className="text-[15px] text-emerald-600" />
                        <span>{tx("পেমেন্ট ও কুরিয়ার তথ্য")}</span>
                      </p>
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">{tx("পেমেন্ট:")}</span>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {tx(paymentMethodLabel(detail.paymentMethod))}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">{tx("কুরিয়ার:")}</span>
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {detail.courierName || tx("নির্ধারিত হয়নি")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">{tx("ট্র্যাকিং কোড:")}</span>
                          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                            {detail.trackingNumber || tx("প্রযোজ্য নয়")}
                          </span>
                        </div>
                        {detail.deliveredAt ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-neutral-500 dark:text-neutral-400">{tx("ডেলিভারি:")}</span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatBanglaDate(detail.deliveredAt)}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Itemized Product List */}
                  <div className="overflow-hidden rounded-xl border border-neutral-200/80 dark:border-white/10">
                    <div className="border-b border-neutral-100 bg-neutral-50/70 px-4 py-2.5 text-[11px] font-bold text-neutral-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-neutral-300">
                      {tx("অর্ডারকৃত পণ্যসমূহ (")}{detail.items.length}{tx("টি লাইন)")}
                    </div>
                    <div className="divide-y divide-neutral-100 dark:divide-white/5">
                      {detail.items.map((item, idx) => (
                        <div
                          key={`${item.slug}-${item.sku ?? idx}`}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {item.imageSrc ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageSrc}
                                alt={item.title}
                                className="size-11 shrink-0 rounded-lg object-cover ring-1 ring-neutral-200/80 dark:ring-white/10"
                              />
                            ) : (
                              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-400 dark:bg-white/5">
                                <MaterialIcon name="inventory_2" className="text-[20px]" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <Link
                                href={`/products/${item.slug}`}
                                className="block truncate font-bold text-neutral-900 hover:text-emerald-700 hover:underline dark:text-white dark:hover:text-emerald-400"
                              >
                                {item.title}
                              </Link>
                              <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                                {formatCartMoney(item.unitPrice)} × {item.quantity} {tx("পিস")}
                                {item.sku ? ` · SKU: ${item.sku}` : ""}
                              </p>
                            </div>
                          </div>
                          <p className="shrink-0 font-bold tabular-nums text-neutral-950 dark:text-white">
                            {formatCartMoney(item.lineTotal)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Financial Summary */}
                  <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-4 dark:border-white/10 dark:bg-white/[0.02]">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-300">
                        <span>{tx("সাবটোটাল")}</span>
                        <span className="font-semibold tabular-nums">
                          {formatCartMoney(detail.subtotal)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-300">
                        <span>{tx("ডেলিভারি চার্জ")}</span>
                        <span className="font-semibold tabular-nums">
                          {formatCartMoney(detail.shipping)}
                        </span>
                      </div>
                      {detail.couponDiscount > 0 ? (
                        <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                          <span>{tx("কুপন ছাড়")}</span>
                          <span className="font-semibold tabular-nums">
                            −{formatCartMoney(detail.couponDiscount)}
                          </span>
                        </div>
                      ) : null}
                      {detail.manualDiscount > 0 ? (
                        <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                          <span>{tx("অতিরিক্ত ছাড়")}</span>
                          <span className="font-semibold tabular-nums">
                            −{formatCartMoney(detail.manualDiscount)}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between border-t border-neutral-200 pt-2.5 text-sm font-extrabold text-neutral-950 dark:border-white/10 dark:text-white">
                        <span>{tx("সর্বমোট বিল")}</span>
                        <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatCartMoney(detail.total)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 pt-2">
                        <div className="rounded-lg bg-emerald-50/70 px-3 py-2 dark:bg-emerald-950/30">
                          <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {tx("পরিশোধিত")}
                          </p>
                          <p className="mt-0.5 text-sm font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
                            {formatCartMoney(detail.paidAmount)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-amber-50/80 px-3 py-2 dark:bg-amber-950/30">
                          <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            {tx("বাকি (Due)")}
                          </p>
                          <p className="mt-0.5 text-sm font-bold tabular-nums text-amber-950 dark:text-amber-200">
                            {formatCartMoney(detail.dueAmount)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3.5 dark:border-white/10 dark:bg-white/[0.03]">
              <button
                type="button"
                disabled={!detail}
                onClick={() => {
                  if (detail) {
                    printCustomerInvoice(detail, {
                      customerEmail: customer?.email,
                      siteContact,
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-bold text-neutral-900 shadow-2xs transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
              >
                <MaterialIcon name="print" className="text-[17px]" />
                <span>{tx("Print Invoice")}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOrderNumber(null)}
                  className="rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/10"
                >
                  {tx("বন্ধ করুন")}
                </button>
                <Link
                  href={`/dashboard/tracking?order=${encodeURIComponent(modalOrderNumber)}`}
                  onClick={() => setModalOrderNumber(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                >
                  <MaterialIcon name="local_shipping" className="text-[16px]" />
                  <span>{tx("ট্র্যাকিং দেখুন")}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Self-Cancel Modal (new orders only) */}
      {cancelOrderNum ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !cancelSubmitting) {
              setCancelOrderNum(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#131c1b]">
            <h3 className="text-base font-bold text-neutral-950 dark:text-white">
              {tx("অর্ডার বাতিল করুন")} (#{cancelOrderNum})
            </h3>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {tx("অর্ডারটি বাতিল করার কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।")}
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={tx("যেমন: ভুল পণ্য অর্ডার করেছি / ঠিকানা পরিবর্তন করতে চাই")}
              className="mt-3 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-900 outline-none focus:border-rose-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={cancelSubmitting}
                onClick={() => setCancelOrderNum(null)}
                className="rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-white/10 dark:text-neutral-300"
              >
                {tx("বন্ধ করুন")}
              </button>
              <button
                type="button"
                disabled={cancelSubmitting || cancelReason.trim().length < 3}
                onClick={() => void handleSelfCancelSubmit()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {cancelSubmitting ? tx("বাতিল হচ্ছে...") : tx("নিশ্চিত করুন")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Return / Replacement Request Modal (delivered orders within window) */}
      {returnOrderNum ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !returnSubmitting) {
              setReturnOrderNum(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#131c1b]">
            <h3 className="text-base font-bold text-neutral-950 dark:text-white">
              {tx("রিটার্ন / রিপ্লেসমেন্ট অনুরোধ")} (#{returnOrderNum})
            </h3>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {tx(
                "সমস্যার বিবরণ ও ছবি দিন। আমাদের টিম যাচাই করে যোগাযোগ করবে (কোনো স্বয়ংক্রিয় রিফান্ড ইস্যু হয় না)।",
              )}
            </p>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setReturnType("return")}
                className={cn(
                  "flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                  returnType === "return"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-neutral-200 text-neutral-600 dark:border-white/10 dark:text-neutral-300",
                )}
              >
                {tx("রিটার্ন")}
              </button>
              <button
                type="button"
                onClick={() => setReturnType("replacement")}
                className={cn(
                  "flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                  returnType === "replacement"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-neutral-200 text-neutral-600 dark:border-white/10 dark:text-neutral-300",
                )}
              >
                {tx("রিপ্লেসমেন্ট")}
              </button>
            </div>

            <textarea
              rows={3}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder={tx("পণ্যটিতে কী সমস্যা হয়েছে তা বিস্তারিত লিখুন (কমপক্ষে ৫ অক্ষর)")}
              className="mt-3 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />

            <div className="mt-3">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {tx("প্রমাণ হিসেবে ছবি যোগ করুন (সর্বোচ্চ ৪টি, প্রাইভেট)")}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={returnUploading || returnPhotos.length >= 4}
                onChange={(e) => void handleReturnPhotoSelect(e.target.files)}
                className="mt-1.5 block w-full text-xs text-neutral-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-800 hover:file:bg-emerald-100 dark:text-neutral-300"
              />
              {returnPhotos.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {returnPhotos.map((p, idx) => (
                    <div
                      key={p.token}
                      className="relative overflow-hidden rounded-lg border border-neutral-200 dark:border-white/10"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.previewUrl}
                        alt={`Upload ${idx + 1}`}
                        className="size-14 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setReturnPhotos((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="absolute top-0.5 right-0.5 rounded-full bg-black/70 px-1 text-[10px] text-white"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={returnSubmitting}
                onClick={() => setReturnOrderNum(null)}
                className="rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-white/10 dark:text-neutral-300"
              >
                {tx("বন্ধ করুন")}
              </button>
              <button
                type="button"
                disabled={
                  returnSubmitting ||
                  returnUploading ||
                  returnReason.trim().length < 5
                }
                onClick={() => void handleReturnSubmit()}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {returnSubmitting ? tx("জমা হচ্ছে...") : tx("অনুরোধ পাঠান")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function DashboardOrdersPage() {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={
        <DashboardCard className="py-12 text-center text-xs text-neutral-500">
          {tx("অর্ডার লোড হচ্ছে...")}
        </DashboardCard>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}
