"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { WebPushToggle } from "@/components/realtime/web-push-toggle";
import {
  getAdminCommunicationSummary,
  listAdminConversations,
} from "@/lib/mart-api/admin-communication";
import {
  ADMIN_COMMUNICATION_CHANGED,
  channelTypeLabel,
  formatChatTime,
  parseRealtimeMessagePayload,
  type ConversationItem,
} from "@/lib/mart-api/communication";
import {
  CHAT_SOUND_CHANGED_EVENT,
  claimChatAlertMessage,
  formatChatTabTitle,
  getBrowserNotificationPermission,
  installChatAudioUnlock,
  isChatSoundEnabled,
  isIncomingSupportSenderRole,
  playChatChime,
  requestBrowserNotificationPermission,
  setChatSoundEnabled,
  shouldSuppressChatAlert,
  showChatBrowserNotification,
  type BrowserNotificationPermission,
} from "@/lib/realtime/chat-sound";
import { MartApiError } from "@/lib/mart-api/products";
import { useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

type ChatToastItem = {
  id: string;
  conversationId: string;
  senderName: string;
  excerpt: string;
};

type AdminChatAlertsContextValue = {
  enabled: boolean;
  unreadCount: number;
  recentUnread: ConversationItem[];
  soundEnabled: boolean;
  permission: BrowserNotificationPermission;
  toggleSound: () => void;
  requestNotificationPermission: () => void;
  refresh: () => void;
  setActiveConversationId: (id: string | null) => void;
};

const AdminChatAlertsContext = createContext<AdminChatAlertsContextValue | null>(null);

export function useAdminChatAlerts(): AdminChatAlertsContextValue {
  const ctx = useContext(AdminChatAlertsContext);
  if (!ctx) {
    return {
      enabled: false,
      unreadCount: 0,
      recentUnread: [],
      soundEnabled: true,
      permission: "unsupported",
      toggleSound: () => undefined,
      requestNotificationPermission: () => undefined,
      refresh: () => undefined,
      setActiveConversationId: () => undefined,
    };
  }
  return ctx;
}

export function AdminChatAlertsProvider({
  enabled = true,
  children,
}: {
  enabled?: boolean;
  children: ReactNode;
}) {
  const { tx } = useI18n();
  const pathname = usePathname() || "";
  const { canRead } = useAdminPermissions("communication");
  const active = enabled && canRead;

  const [unreadCount, setUnreadCount] = useState(0);
  const [recentUnread, setRecentUnread] = useState<ConversationItem[]>([]);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() =>
    isChatSoundEnabled("admin"),
  );
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [toasts, setToasts] = useState<ChatToastItem[]>([]);

  const activeConversationIdRef = useRef<string | null>(null);
  const authStoppedRef = useRef(false);
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (active) {
      authStoppedRef.current = false;
    }
  }, [active]);

  const setActiveConversationId = useCallback((id: string | null) => {
    activeConversationIdRef.current = id;
  }, []);

  useEffect(() => {
    installChatAudioUnlock();
    const onSoundChange = (event: Event) => {
      const detail = (event as CustomEvent<{ scope?: string; enabled?: boolean }>).detail;
      if (detail?.scope === "admin" && typeof detail.enabled === "boolean") {
        setSoundEnabledState(detail.enabled);
      }
    };
    window.addEventListener(CHAT_SOUND_CHANGED_EVENT, onSoundChange);
    return () => window.removeEventListener(CHAT_SOUND_CHANGED_EVENT, onSoundChange);
  }, []);

  const refresh = useCallback(() => {
    if (!active || authStoppedRef.current) return;
    void getAdminCommunicationSummary()
      .then((summary) => {
        if (!authStoppedRef.current) setUnreadCount(summary.unreadConversationsCount);
      })
      .catch((err: unknown) => {
        if (err instanceof MartApiError && err.code === "unauthorized") {
          authStoppedRef.current = true;
        }
      });

    void listAdminConversations({ page: 1, pageSize: 15 })
      .then((res) => {
        if (!authStoppedRef.current) {
          setRecentUnread(res.items.filter((c) => c.unreadCount > 0).slice(0, 6));
        }
      })
      .catch(() => undefined);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) refresh();
    });
    const onChanged = () => refresh();
    window.addEventListener(ADMIN_COMMUNICATION_CHANGED, onChanged);
    return () => {
      alive = false;
      window.removeEventListener(ADMIN_COMMUNICATION_CHANGED, onChanged);
    };
  }, [active, refresh]);

  // Coordinate browser tab title for unread messages
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    document.title = formatChatTabTitle(document.title, unreadCount);
    return () => {
      document.title = formatChatTabTitle(document.title, 0);
    };
  }, [active, unreadCount, pathname]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useRealtimeEvent(
    "admin",
    "message.created",
    (envelope) => {
      const incoming = parseRealtimeMessagePayload(envelope.data);
      if (!incoming) return;

      // Refresh badge + recent unread list
      refresh();

      // Only alert for non-internal incoming messages from customers/sellers/dropshippers (not staff)
      if (incoming.isInternalNote) return;
      if (!isIncomingSupportSenderRole(incoming.senderRole)) {
        return;
      }

      const onInboxPage = pathnameRef.current.startsWith("/admin/communication");
      const activeConv = onInboxPage ? activeConversationIdRef.current : null;
      const vis =
        typeof document !== "undefined" ? document.visibilityState : "visible";

      if (
        shouldSuppressChatAlert({
          scope: "admin",
          conversationId: incoming.conversationId,
          senderId: incoming.senderId,
          currentUserId: null,
          senderRole: incoming.senderRole,
          isInternalNote: incoming.isInternalNote,
          visibilityState: vis,
          activeConversationId: activeConv,
        })
      ) {
        return;
      }

      // Cross-tab deduplication: only one tab chimes & fires desktop notification
      const claimed = claimChatAlertMessage("admin", incoming.id);
      if (!claimed) return;

      void playChatChime("admin");

      const senderName =
        incoming.senderName?.trim() ||
        (incoming.senderRole === "seller"
          ? "Seller"
          : incoming.senderRole === "dropshipper"
            ? "Dropshipper"
            : "Customer");
      const excerpt =
        incoming.body.trim().slice(0, 120) ||
        (incoming.attachmentUrl ? "Sent an image attachment" : "New message");

      const href = `/admin/communication?id=${encodeURIComponent(incoming.conversationId)}`;

      if (vis !== "visible") {
        showChatBrowserNotification({
          title: `New message from ${senderName}`,
          body: excerpt,
          conversationId: incoming.conversationId,
          href,
        });
      }

      const toast: ChatToastItem = {
        id: incoming.id,
        conversationId: incoming.conversationId,
        senderName,
        excerpt,
      };
      setToasts((prev) => [toast, ...prev.filter((t) => t.id !== toast.id)].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 6000);
    },
    active,
  );

  const toggleSound = useCallback(() => {
    const next = !isChatSoundEnabled("admin");
    setChatSoundEnabled("admin", next);
    setSoundEnabledState(next);
    if (next) {
      void playChatChime("admin");
    }
  }, []);

  const requestNotificationPermission = useCallback(() => {
    void requestBrowserNotificationPermission().then(setPermission);
  }, []);

  return (
    <AdminChatAlertsContext.Provider
      value={{
        enabled: canRead,
        unreadCount,
        recentUnread,
        soundEnabled,
        permission,
        toggleSound,
        requestNotificationPermission,
        refresh,
        setActiveConversationId,
      }}
    >
      {children}

      {/* Floating Bottom-Right In-App Chat Toasts */}
      {canRead && toasts.length > 0 ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 print:hidden"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/10 animate-in fade-in slide-in-from-bottom-2 duration-200"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <MaterialIcon name="chat" className="text-[19px]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {toast.senderName}
                  </p>
                  <button
                    type="button"
                    onClick={() => dismissToast(toast.id)}
                    aria-label={tx("Dismiss notification")}
                    className="-mr-1 -mt-0.5 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <MaterialIcon name="close" className="text-[15px]" />
                  </button>
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                  {toast.excerpt}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Link
                    href={`/admin/communication?id=${encodeURIComponent(toast.conversationId)}`}
                    onClick={() => dismissToast(toast.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-800"
                  >
                    <MaterialIcon name="reply" className="text-[14px]" />
                    {tx("Reply")}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </AdminChatAlertsContext.Provider>
  );
}

/**
 * Header Message Icon + Popover placed next to OrderAlertBell in AdminShell.
 */
export function AdminChatBell() {
  const { tx } = useI18n();
  const {
    enabled,
    unreadCount,
    recentUnread,
    soundEnabled,
    permission,
    toggleSound,
    requestNotificationPermission,
    refresh,
  } = useAdminChatAlerts();

  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  if (!enabled) return null;

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) refresh();
        }}
        aria-label={
          unreadCount > 0
            ? `Messages (${unreadCount} unread)`
            : "Messages"
        }
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
          open && "bg-slate-100 text-slate-900",
        )}
      >
        <MaterialIcon name="forum" className="text-[21px]" />
        {unreadCount > 0 ? (
          <span className="absolute top-0.5 right-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-emerald-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white ring-2 ring-white tabular-nums">
            {badgeText}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 max-w-[calc(100vw-1.5rem)] origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-bold text-slate-900">{tx("Messages")}</p>
              <p className="text-[11px] text-slate-500">
                {unreadCount > 0
                  ? `${unreadCount} unread conversation${unreadCount === 1 ? "" : "s"}`
                  : tx("All caught up")}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? "Mute chat sound" : "Unmute chat sound"}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MaterialIcon
                name={soundEnabled ? "volume_up" : "volume_off"}
                className="text-[15px]"
              />
              {soundEnabled ? tx("Sound On") : tx("Muted")}
            </button>
          </div>

          {/* Desktop Notification Permission Prompt + Web Push */}
          {permission === "default" ? (
            <div className="flex items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/70 px-3.5 py-2">
              <span className="text-[11px] font-medium text-indigo-900">
                {tx("Get alerts when tab is in background")}
              </span>
              <button
                type="button"
                onClick={requestNotificationPermission}
                className="shrink-0 rounded-md bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white transition hover:bg-indigo-700"
              >
                {tx("Enable Desktop Notifications")}
              </button>
            </div>
          ) : null}
          <div className="border-b border-slate-100 px-3.5 py-2 empty:hidden">
            <WebPushToggle scope="admin" variant="compact" className="w-full justify-center" />
          </div>

          {/* Recent Unread Threads */}
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {recentUnread.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <MaterialIcon
                  name="mark_chat_read"
                  className="text-[28px] text-slate-300"
                />
                <p className="mt-1.5 text-xs font-medium text-slate-500">
                  {tx("No unread messages right now.")}
                </p>
              </div>
            ) : (
              recentUnread.map((conv) => {
                const name =
                  conv.dropshipper?.fullName ||
                  conv.customer?.fullName ||
                  conv.seller?.fullName ||
                  conv.subject ||
                  "Conversation";
                return (
                  <Link
                    key={conv.id}
                    href={`/admin/communication?id=${encodeURIComponent(conv.id)}`}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-slate-50"
                  >
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700">
                      {name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {name}
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {formatChatTime(conv.lastMessageAt || conv.updatedAt)}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {channelTypeLabel(conv.type)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-700">
                        {conv.lastMessagePreview || conv.subject}
                      </p>
                    </div>
                    <span className="mt-1 inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      {conv.unreadCount}
                    </span>
                  </Link>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-slate-50/70 p-2">
            <Link
              href="/admin/communication"
              onClick={() => setOpen(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <MaterialIcon name="inbox" className="text-[15px]" />
              {tx("Open Inbox")}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
