"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  getCustomerNotifications,
  markAllCustomerNotificationsRead,
  type CustomerNotificationItem,
} from "@/lib/mart-api/customer";
import { useRealtimeConnection, useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { WS_RECONCILE_POLL_MS } from "@/lib/realtime/ws-client";
import { cn } from "@/lib/utils";
import { MaterialIcon } from "./material-icon";

export const CUSTOMER_NOTIFICATIONS_CHANGED =
  "implesia:customer-notifications-changed";

const CUSTOMER_FALLBACK_POLL_MS = 60_000;
const MAX_BELL_NOTIFICATIONS = 10;

const SOUND_MUTE_KEY = "implesia.customer.notif.muted";
const SOUND_LAST_CHIME_KEY = "implesia.customer.notif.last_chime";
const SOUND_CHANNEL_NAME = "implesia-customer-notif-sound";

let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function unlockAudioOnGesture() {
  if (audioUnlocked) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().then(() => {
      audioUnlocked = true;
    }).catch(() => undefined);
  } else {
    audioUnlocked = true;
  }
}

function playNotificationChime() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === "suspended") return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 659.25, start: now, duration: 0.14 }, // E5
      { freq: 880.0, start: now + 0.11, duration: 0.24 }, // A5
    ];
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, note.start);
      gain.gain.setValueAtTime(0.0001, note.start);
      gain.gain.exponentialRampToValueAtTime(0.14, note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, note.start + note.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(note.start);
      osc.stop(note.start + note.duration + 0.02);
    }
  } catch {
    /* Ignore Web Audio errors on unsupported environments */
  }
}

function claimChimeOnce(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.localStorage.getItem(SOUND_MUTE_KEY) === "1") return false;
    if (window.localStorage.getItem(SOUND_LAST_CHIME_KEY) === key) return false;
    window.localStorage.setItem(SOUND_LAST_CHIME_KEY, key);
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SOUND_CHANNEL_NAME);
      ch.postMessage({ type: "chimed", key });
      ch.close();
    }
    return true;
  } catch {
    return true;
  }
}

export function notifyCustomerNotificationsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CUSTOMER_NOTIFICATIONS_CHANGED));
}

export function formatNotificationTime(iso: string): string {
  try {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export function useCustomerUnreadCount(enabled: boolean): number {
  const [count, setCount] = useState(0);
  const { state: wsState } = useRealtimeConnection("customer", enabled);

  useRealtimeEvent(
    "customer",
    "notification.unread",
    (envelope) => {
      const next = envelope.data?.unread_count;
      if (typeof next === "number" && Number.isFinite(next) && next >= 0) {
        setCount(next);
      }
    },
    enabled,
  );

  useRealtimeEvent(
    "customer",
    "notification.created",
    (envelope) => {
      const next = envelope.data?.unread_count;
      if (typeof next === "number" && Number.isFinite(next) && next >= 0) {
        setCount(next);
      } else {
        setCount((prev) => prev + 1);
      }
    },
    enabled,
  );

  useEffect(() => {
    if (!enabled) return;
    let alive = true;

    const load = () => {
      void getCustomerNotifications(1)
        .then((res) => {
          if (alive) setCount(res.unreadCount);
        })
        .catch(() => undefined);
    };

    load();
    const intervalMs =
      wsState === "connected" ? WS_RECONCILE_POLL_MS : CUSTOMER_FALLBACK_POLL_MS;
    const timer = window.setInterval(load, intervalMs);
    window.addEventListener("focus", load);
    window.addEventListener(CUSTOMER_NOTIFICATIONS_CHANGED, load);

    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
      window.removeEventListener(CUSTOMER_NOTIFICATIONS_CHANGED, load);
    };
  }, [enabled, wsState]);

  return enabled ? count : 0;
}

export function CustomerNotificationBell({
  enabled,
  className,
}: {
  enabled: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const [items, setItems] = useState<CustomerNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [muted, setMuted] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(SOUND_MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const prevUnreadRef = useRef(0);
  const { state: wsState } = useRealtimeConnection("customer", enabled);

  const close = useCallback(() => setOpenPath(null), []);

  // Unlock Web Audio API on first user gesture
  useEffect(() => {
    if (!enabled) return;
    const unlock = () => unlockAudioOnGesture();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [enabled]);

  // Keep mute state synced across tabs
  useEffect(() => {
    if (!enabled) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === SOUND_MUTE_KEY) {
        setMuted(e.newValue === "1");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [enabled]);

  const applyIncoming = useCallback(
    (data: { items: CustomerNotificationItem[]; unreadCount: number }) => {
      const incomingIds = data.items.map((item) => item.id);
      if (initializedRef.current) {
        const newestUnread = data.items.find(
          (item) => !item.isRead && !knownIdsRef.current.has(item.id),
        );
        const countIncreased = data.unreadCount > prevUnreadRef.current;
        if (newestUnread || countIncreased) {
          const chimeKey = newestUnread
            ? `id:${newestUnread.id}`
            : `count:${data.unreadCount}:${incomingIds[0] ?? "none"}`;
          if (claimChimeOnce(chimeKey)) {
            playNotificationChime();
          }
        }
      } else {
        initializedRef.current = true;
      }

      for (const id of incomingIds) knownIdsRef.current.add(id);
      prevUnreadRef.current = data.unreadCount;
      setItems(data.items);
      setUnreadCount(data.unreadCount);
    },
    [],
  );

  const refresh = useCallback(
    async (showSpinner = false) => {
      if (!enabled) return;
      if (showSpinner) setLoading(true);
      try {
        const data = await getCustomerNotifications(MAX_BELL_NOTIFICATIONS);
        applyIncoming(data);
      } catch {
        /* Ignore transient errors on bell refresh */
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [enabled, applyIncoming],
  );

  useRealtimeEvent(
    "customer",
    "notification.created",
    (envelope) => {
      const data = envelope.data;
      if (!data) return;
      const id = typeof data.id === "string" ? data.id : "";
      if (!id) return;

      const createdAt =
        typeof data.created_at === "string"
          ? data.created_at
          : new Date().toISOString();
      const created: CustomerNotificationItem = {
        id,
        userId: typeof data.user_id === "string" ? data.user_id : "",
        orderId: typeof data.order_id === "string" ? data.order_id : null,
        type: typeof data.type === "string" ? data.type : "order_status",
        title: typeof data.title === "string" ? data.title : "New notification",
        message: typeof data.message === "string" ? data.message : "",
        isRead: false,
        language: "en",
        createdAt,
        updatedAt: createdAt,
      };

      const isNew = !knownIdsRef.current.has(id);
      knownIdsRef.current.add(id);
      initializedRef.current = true;

      if (isNew && claimChimeOnce(`id:${id}`)) {
        playNotificationChime();
      }

      setItems((prev) => {
        const deduped = [created, ...prev.filter((row) => row.id !== id)];
        return deduped.slice(0, MAX_BELL_NOTIFICATIONS);
      });

      const serverUnread = data.unread_count;
      if (typeof serverUnread === "number" && Number.isFinite(serverUnread) && serverUnread >= 0) {
        prevUnreadRef.current = serverUnread;
        setUnreadCount(serverUnread);
      } else if (isNew) {
        setUnreadCount((prev) => {
          const next = prev + 1;
          prevUnreadRef.current = next;
          return next;
        });
      }
      notifyCustomerNotificationsChanged();
    },
    enabled,
  );

  useRealtimeEvent(
    "customer",
    "notification.unread",
    (envelope) => {
      const next = envelope.data?.unread_count;
      if (typeof next === "number" && Number.isFinite(next) && next >= 0) {
        prevUnreadRef.current = next;
        setUnreadCount(next);
        if (next === 0) {
          setItems((prev) => prev.map((row) => ({ ...row, isRead: true })));
        }
      }
    },
    enabled,
  );

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const sync = () => {
      void getCustomerNotifications(MAX_BELL_NOTIFICATIONS)
        .then((data) => {
          if (!alive) return;
          applyIncoming(data);
        })
        .catch(() => undefined);
    };
    sync();
    const intervalMs =
      wsState === "connected" ? WS_RECONCILE_POLL_MS : CUSTOMER_FALLBACK_POLL_MS;
    const timer = window.setInterval(sync, intervalMs);
    window.addEventListener("focus", sync);
    window.addEventListener(CUSTOMER_NOTIFICATIONS_CHANGED, sync);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
      window.removeEventListener(CUSTOMER_NOTIFICATIONS_CHANGED, sync);
    };
  }, [enabled, wsState, applyIncoming]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        close();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  if (!enabled) return null;

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  function toggleMute() {
    unlockAudioOnGesture();
    const next = !muted;
    setMuted(next);
    try {
      window.localStorage.setItem(SOUND_MUTE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (!next) {
      playNotificationChime();
    }
  }

  function handleItemClick(item: CustomerNotificationItem) {
    close();
    router.push(`/dashboard/notifications/${encodeURIComponent(item.id)}`);
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await markAllCustomerNotificationsRead();
      setItems((prev) => prev.map((row) => ({ ...row, isRead: true })));
      setUnreadCount(0);
      prevUnreadRef.current = 0;
      notifyCustomerNotificationsChanged();
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => {
          unlockAudioOnGesture();
          const nextOpen = !open;
          setOpenPath(nextOpen ? pathname : null);
          if (nextOpen) {
            void refresh(items.length === 0);
          }
        }}
        className={cn(
          "relative inline-flex size-9 items-center justify-center rounded-full border border-transparent text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:text-neutral-200 dark:hover:bg-white/10 dark:hover:text-white",
          open &&
            "border-neutral-200 bg-neutral-100 text-neutral-950 dark:border-white/15 dark:bg-white/10 dark:text-white",
        )}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="menu"
        title="Notifications"
      >
        <MaterialIcon
          name={unreadCount > 0 ? "notifications_active" : "notifications"}
          className="text-[21px]"
        />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white tabular-nums dark:ring-[#121a19]">
            {badgeLabel}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(92vw,23rem)] origin-top-right overflow-hidden rounded-2xl border border-neutral-200/90 bg-white text-neutral-900 shadow-2xl shadow-black/10 ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 dark:border-white/10 dark:bg-[#131c1b] dark:text-neutral-100"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-neutral-100 bg-neutral-50/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-neutral-950 dark:text-white">
                Notifications
              </span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 tabular-nums dark:bg-emerald-950/70 dark:text-emerald-300">
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute notification sound" : "Mute notification sound"}
                title={muted ? "Sound muted — click to enable" : "Sound enabled — click to mute"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <MaterialIcon
                  name={muted ? "volume_off" : "volume_up"}
                  className="text-[16px]"
                />
              </button>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  disabled={markingAll}
                  onClick={() => void handleMarkAllRead()}
                  className="text-[11px] font-semibold text-emerald-700 transition-colors hover:text-emerald-800 hover:underline disabled:opacity-50 dark:text-emerald-400"
                >
                  Mark all read
                </button>
              ) : null}
            </div>
          </div>

          {/* Preview list */}
          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100 dark:divide-white/5">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="size-5 animate-spin rounded-full border-2 border-neutral-300 border-t-emerald-600" />
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <span className="mx-auto grid size-10 place-items-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-white/5">
                  <MaterialIcon name="notifications_none" className="text-[22px]" />
                </span>
                <p className="mt-2.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  No notifications yet
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Order confirmations and delivery updates will appear here.
                </p>
              </div>
            ) : (
              items.slice(0, MAX_BELL_NOTIFICATIONS).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => handleItemClick(item)}
                  className={cn(
                    "flex w-full items-start gap-3 border-l-[3px] px-4 py-3 text-left transition-colors",
                    !item.isRead
                      ? "border-l-emerald-600 bg-emerald-50/80 hover:bg-emerald-100/60 dark:border-l-emerald-400 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/50"
                      : "border-l-transparent bg-neutral-50/60 hover:bg-neutral-100/70 dark:bg-transparent dark:hover:bg-white/5",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      item.isRead
                        ? "bg-neutral-300 dark:bg-neutral-600"
                        : "bg-emerald-600 shadow-[0_0_6px_rgba(5,150,105,0.6)] dark:bg-emerald-400",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={cn(
                          "truncate text-xs",
                          item.isRead
                            ? "font-medium text-neutral-700 dark:text-neutral-300"
                            : "font-bold text-neutral-950 dark:text-white",
                        )}
                      >
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-neutral-400 dark:text-neutral-500">
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                      {item.message}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-neutral-100 bg-neutral-50/70 p-2 dark:border-white/10 dark:bg-white/[0.03]">
            <Link
              href="/dashboard/notifications"
              onClick={close}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <span>View all notifications</span>
              <MaterialIcon name="arrow_forward" className="text-[15px]" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
