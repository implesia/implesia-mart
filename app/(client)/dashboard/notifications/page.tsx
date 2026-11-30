"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { WebPushToggle } from "@/components/realtime/web-push-toggle";
import {
  getCustomerNotifications,
  markAllCustomerNotificationsRead,
  setCustomerNotificationReadState,
  type CustomerNotificationItem,
} from "@/lib/mart-api/customer";
import { cn } from "@/lib/utils";

import {
  formatNotificationTime,
  notifyCustomerNotificationsChanged,
} from "../../_components/common/customer-notification-bell";
import { MaterialIcon } from "../../_components/common/material-icon";
import { DashboardCard } from "../_components/dashboard-ui";
import { useI18n } from "@/lib/i18n/provider";

type FilterTab = "all" | "unread" | "read";

const ORDER_NUMBER_RE = /#(IM-[A-Z0-9]+|[A-Z]{2,5}-[A-Z0-9]+)/i;

function extractOrderNumber(item: CustomerNotificationItem): string | null {
  const match =
    item.message.match(ORDER_NUMBER_RE) ?? item.title.match(ORDER_NUMBER_RE);
  return match?.[1]?.toUpperCase() ?? null;
}

function formatExactDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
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

export default function DashboardNotificationsPage() {
  const { tx } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<CustomerNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [markingAll, setMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await getCustomerNotifications(50);
        if (!cancelled) setItems(data.items);
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Could not load notifications.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const unreadCount = useMemo(
    () => items.filter((item) => !item.isRead).length,
    [items],
  );
  const readCount = items.length - unreadCount;

  const visibleItems = useMemo(() => {
    if (filter === "unread") return items.filter((item) => !item.isRead);
    if (filter === "read") return items.filter((item) => item.isRead);
    return items;
  }, [items, filter]);

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await markAllCustomerNotificationsRead();
      setItems((prev) => prev.map((row) => ({ ...row, isRead: true })));
      notifyCustomerNotificationsChanged();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not mark all notifications as read.",
      );
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleToggleReadState(item: CustomerNotificationItem) {
    const nextRead = !item.isRead;
    setBusyId(item.id);
    try {
      const updated = await setCustomerNotificationReadState(item.id, nextRead);
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      notifyCustomerNotificationsChanged();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not update notification status.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function handleCardClick(item: CustomerNotificationItem) {
    router.push(`/dashboard/notifications/${encodeURIComponent(item.id)}`);
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <DashboardCard>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold tracking-tight text-neutral-950 sm:text-xl dark:text-white">
                {tx("Notifications")}
              </h2>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                  {unreadCount} {tx("unread")}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {tx("Real-time updates for order confirmations, packing, courier dispatch, and delivery.")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <WebPushToggle scope="customer" variant="compact" />
            {/* Filter Tabs */}
            <div className="flex items-center gap-1 rounded-xl border border-neutral-200/90 bg-neutral-100/70 p-1 dark:border-white/10 dark:bg-[#0e1514]">
              {(
                [
                  { id: "all", label: "All", count: items.length },
                  { id: "unread", label: "Unread", count: unreadCount },
                  { id: "read", label: "Read", count: readCount },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                    filter === tab.id
                      ? "bg-white text-emerald-800 shadow-xs dark:bg-white/10 dark:text-white"
                      : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white",
                  )}
                >
                  {tx(tab.label)} ({tab.count})
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={unreadCount === 0 || markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
            >
              <MaterialIcon name="done_all" className="text-[16px]" />
              <span>{markingAll ? tx("Updating...") : tx("Mark all as read")}</span>
            </button>
          </div>
        </div>

        {/* 30-Day Retention Notice */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200/70 bg-sky-50/60 px-3.5 py-2.5 text-[11px] text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200">
          <MaterialIcon
            name="info"
            className="mt-0.5 shrink-0 text-[16px] text-sky-600 dark:text-sky-400"
          />
          <p className="leading-relaxed">
            {tx("Notifications are automatically retained for")} <strong>{tx("30 days")}</strong> {tx("and purged afterward to keep your account history clean.")}
          </p>
        </div>
      </DashboardCard>

      {/* Error */}
      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      {/* Notification List */}
      {loading ? (
        <DashboardCard className="py-12 text-center text-xs text-neutral-500">
          <div className="mx-auto size-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="mt-3">{tx("Loading notifications...")}</p>
        </DashboardCard>
      ) : visibleItems.length === 0 ? (
        <DashboardCard className="py-12 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-white/5">
            <MaterialIcon
              name={
                filter === "unread"
                  ? "mark_email_read"
                  : filter === "read"
                    ? "drafts"
                    : "notifications_none"
              }
              className="text-[28px]"
            />
          </span>
          <h3 className="mt-3 text-sm font-bold text-neutral-900 dark:text-white">
            {filter === "unread"
              ? tx("You're all caught up!")
              : filter === "read"
                ? tx("No read notifications yet")
                : tx("No notifications yet")}
          </h3>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {filter === "unread"
              ? tx("You have read every notification in your inbox.")
              : tx("Order updates and delivery alerts will appear here.")}
          </p>
        </DashboardCard>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const orderNumber = extractOrderNumber(item);
            const isBusy = busyId === item.id;
            const isUnread = !item.isRead;
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => handleCardClick(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleCardClick(item);
                  }
                }}
                className={cn(
                  "group cursor-pointer rounded-2xl border p-4 transition-all hover:shadow-sm sm:p-5",
                  isUnread
                    ? "border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/60 dark:border-emerald-800/60 dark:border-l-emerald-400 dark:bg-emerald-950/25"
                    : "border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#131c1b]",
                )}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      isUnread
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-neutral-400",
                    )}
                  >
                    <MaterialIcon
                      name={
                        item.type === "order_status"
                          ? "local_shipping"
                          : "notifications"
                      }
                      className="text-[20px]"
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isUnread ? (
                        <span className="size-2.5 shrink-0 rounded-full bg-emerald-600 shadow-[0_0_8px_rgba(5,150,105,0.65)] dark:bg-emerald-400" />
                      ) : null}
                      <h3
                        className={cn(
                          "text-sm",
                          isUnread
                            ? "font-bold text-neutral-950 dark:text-white"
                            : "font-medium text-neutral-700 dark:text-neutral-300",
                        )}
                      >
                        {item.title}
                      </h3>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          isUnread
                            ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-neutral-950"
                            : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-neutral-400",
                        )}
                      >
                        {isUnread ? tx("Unread") : tx("Read")}
                      </span>
                      {orderNumber ? (
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-bold text-neutral-700 dark:bg-white/10 dark:text-neutral-300">
                          #{orderNumber}
                        </span>
                      ) : null}
                    </div>

                    <p
                      className={cn(
                        "mt-1.5 text-xs leading-relaxed",
                        isUnread
                          ? "text-neutral-800 dark:text-neutral-200"
                          : "text-neutral-500 dark:text-neutral-400",
                      )}
                    >
                      {item.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                        {formatNotificationTime(item.createdAt)} ·{" "}
                        {formatExactDateTime(item.createdAt)}
                      </span>

                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleReadState(item)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50",
                            isUnread
                              ? "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800/50 dark:bg-white/5 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-neutral-300 dark:hover:bg-white/10",
                          )}
                        >
                          <MaterialIcon
                            name={isUnread ? "mark_email_read" : "mark_email_unread"}
                            className="text-[14px]"
                          />
                          <span>
                            {isUnread ? tx("Mark as Read") : tx("Mark as Unread")}
                          </span>
                        </button>

                        <Link
                          href={`/dashboard/notifications/${encodeURIComponent(item.id)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                        >
                          <span>{tx("View Details")}</span>
                          <MaterialIcon name="arrow_forward" className="text-[14px]" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
