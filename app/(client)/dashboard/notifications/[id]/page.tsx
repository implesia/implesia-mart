"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  getCustomerNotificationDetail,
  setCustomerNotificationReadState,
  type CustomerNotificationDetail,
} from "@/lib/mart-api/customer";
import { cn } from "@/lib/utils";

import {
  formatNotificationTime,
  notifyCustomerNotificationsChanged,
} from "../../../_components/common/customer-notification-bell";
import { MaterialIcon } from "../../../_components/common/material-icon";
import { DashboardCard } from "../../_components/dashboard-ui";
import { useI18n } from "@/lib/i18n/provider";

function formatExactDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function categoryLabel(type: string): string {
  if (type === "order_status") return "Order Update";
  return type
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function CustomerNotificationDetailPage() {
  const { tx } = useI18n();
  const params = useParams<{ id: string }>();
  const notificationId = params?.id ?? "";

  const [detail, setDetail] = useState<CustomerNotificationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (!notificationId) return;
    let cancelled = false;

    void (async () => {
      try {
        const data = await getCustomerNotificationDetail(notificationId);
        if (cancelled) return;
        setDetail(data);
        setError(null);

        // Automatically mark unread notifications as read on open and sync bell badge
        if (!data.isRead) {
          try {
            const updated = await setCustomerNotificationReadState(data.id, true);
            if (!cancelled) {
              setDetail((prev) =>
                prev ? { ...prev, isRead: updated.isRead } : prev,
              );
              notifyCustomerNotificationsChanged();
            }
          } catch {
            /* Keep detail visible even if auto-mark fails */
          }
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Notification not found.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [notificationId]);

  async function handleToggleReadState() {
    if (!detail || toggling) return;
    setToggling(true);
    try {
      const updated = await setCustomerNotificationReadState(
        detail.id,
        !detail.isRead,
      );
      setDetail((prev) => (prev ? { ...prev, isRead: updated.isRead } : prev));
      notifyCustomerNotificationsChanged();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not update notification status.",
      );
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/notifications"
          className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950 dark:border-white/10 dark:bg-[#131c1b] dark:text-neutral-200 dark:hover:bg-white/10"
        >
          <MaterialIcon name="arrow_back" className="text-[16px]" />
          <span>{tx("Back to Notifications")}</span>
        </Link>

        {detail ? (
          <button
            type="button"
            disabled={toggling}
            onClick={() => void handleToggleReadState()}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50",
              detail.isRead
                ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#131c1b] dark:text-neutral-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300",
            )}
          >
            <MaterialIcon
              name={detail.isRead ? "mark_email_unread" : "mark_email_read"}
              className="text-[16px]"
            />
            <span>
              {toggling
                ? tx("Updating...")
                : detail.isRead
                  ? tx("Mark as Unread")
                  : tx("Mark as Read")}
            </span>
          </button>
        ) : null}
      </div>

      {loading ? (
        <DashboardCard className="py-14 text-center text-xs text-neutral-500">
          <div className="mx-auto size-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="mt-3">{tx("Loading notification details...")}</p>
        </DashboardCard>
      ) : error && !detail ? (
        <DashboardCard className="py-12 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-950/40">
            <MaterialIcon name="notifications_off" className="text-[26px]" />
          </span>
          <h2 className="mt-3 text-base font-bold text-neutral-900 dark:text-white">
            {tx("Notification Unavailable")}
          </h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {error}
          </p>
          <Link
            href="/dashboard/notifications"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            {tx("Return to Notifications")}
          </Link>
        </DashboardCard>
      ) : detail ? (
        <div className="space-y-4">
          <DashboardCard
            className={cn(
              !detail.isRead &&
                "border-l-4 border-l-emerald-600 dark:border-l-emerald-400",
            )}
          >
            {/* Badges Row */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                <MaterialIcon
                  name={
                    detail.type === "order_status"
                      ? "local_shipping"
                      : "notifications"
                  }
                  className="text-[14px]"
                />
                {categoryLabel(detail.type)}
              </span>

              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",
                  detail.isRead
                    ? "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-neutral-300"
                    : "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-neutral-950",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    detail.isRead ? "bg-slate-400" : "bg-white dark:bg-neutral-950",
                  )}
                />
                {detail.isRead ? tx("Read") : tx("Unread")}
              </span>

              <span className="ml-auto text-xs text-neutral-500 dark:text-neutral-400">
                {formatNotificationTime(detail.createdAt)} ·{" "}
                {formatExactDateTime(detail.createdAt)}
              </span>
            </div>

            {/* Full Title & Body */}
            <h1 className="mt-4 text-xl font-bold tracking-tight text-neutral-950 dark:text-white">
              {detail.title}
            </h1>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
              {detail.message}
            </p>
          </DashboardCard>

          {/* Linked Order Card */}
          {detail.orderNumber || detail.orderId ? (
            <DashboardCard>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <MaterialIcon name="receipt_long" className="text-[22px]" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      {tx("Linked Order")}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <p className="font-mono text-base font-bold text-neutral-950 dark:text-white">
                        {detail.orderNumber ? `#${detail.orderNumber}` : tx("Order Details")}
                      </p>
                      {detail.orderStatus ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold capitalize text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {detail.orderStatus}
                        </span>
                      ) : null}
                    </div>
                    {detail.courierName || detail.trackingNumber ? (
                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                        {detail.courierName ? `Courier: ${detail.courierName}` : ""}
                        {detail.courierName && detail.trackingNumber ? " · " : ""}
                        {detail.trackingNumber
                          ? `Tracking: ${detail.trackingNumber}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {detail.orderNumber ? (
                    <Link
                      href={`/dashboard/tracking?order=${encodeURIComponent(detail.orderNumber)}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
                    >
                      <MaterialIcon name="local_shipping" className="text-[16px]" />
                      <span>{tx("Track Order")}</span>
                    </Link>
                  ) : null}
                  <Link
                    href="/dashboard/orders"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                  >
                    <MaterialIcon name="shopping_bag" className="text-[16px]" />
                    <span>{tx("View Order")}</span>
                  </Link>
                </div>
              </div>
            </DashboardCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
