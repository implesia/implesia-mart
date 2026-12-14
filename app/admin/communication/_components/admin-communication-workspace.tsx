"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AdminNotice, AdminPageHeader } from "@/app/admin/_components/admin-ui";
import { useAdminChatAlerts } from "@/app/admin/_components/communication/admin-chat-alerts-provider";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { WebPushToggle } from "@/components/realtime/web-push-toggle";
import {
  getAdminCommunicationSummary,
  getAdminConversationDetail,
  listAdminConversations,
  listAdminMessages,
  markAdminConversationRead,
  sendAdminMessage,
  updateAdminConversation,
  uploadAdminChatAttachment,
} from "@/lib/mart-api/admin-communication";
import {
  filterAssignableStaffUsers,
  mergeIncomingMessage,
  notifyAdminCommunicationChanged,
  parseRealtimeMessagePayload,
  parseRealtimePresencePayload,
  prependOlderMessages,
  primaryParticipant,
  type AdminCommunicationSummary,
  type AdminConversationDetail,
  type ChannelGroup,
  type ConversationItem,
  type ConversationStatus,
  type MessageItem,
} from "@/lib/mart-api/communication";
import { fetchAdminUsers, type AdminUser } from "@/lib/mart-api/users";
import { extractConversationIdFromSearch } from "@/lib/realtime/chat-sound";
import { useRealtimeConnection, useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";

import { ContextPane } from "./context-pane";
import { ConversationListPane } from "./conversation-list-pane";
import { MessageThreadPane } from "./message-thread-pane";
import { useI18n } from "@/lib/i18n/provider";

const CHANNEL_HEADER: Record<ChannelGroup, { title: string; subtitle: string }> = {
  all: {
    title: "All Inbox",
    subtitle: "Unified live messaging for customers, sellers, and dropshippers",
  },
  customer: {
    title: "Customer Chats",
    subtitle: "Direct customer support and order help threads",
  },
  seller: {
    title: "Seller Chats",
    subtitle: "Seller support and customer-to-seller conversations",
  },
  dropshipper: {
    title: "Dropshipper Chats",
    subtitle: "Dropshipper support and wholesale order conversations",
  },
};

function WorkspaceContent({ initialChannelGroup }: { initialChannelGroup?: ChannelGroup }) {
  const { tx } = useI18n();
  const lockedChannel =
    initialChannelGroup && initialChannelGroup !== "all" ? initialChannelGroup : undefined;
  const searchParams = useSearchParams();
  const deepLinkId = extractConversationIdFromSearch(searchParams);
  const { canRead, canWrite, isSuperadmin } = useAdminPermissions("communication");
  const { setActiveConversationId } = useAdminChatAlerts();

  const [summary, setSummary] = useState<AdminCommunicationSummary | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [channelGroup, setChannelGroup] = useState<ChannelGroup>(
    initialChannelGroup ?? "all",
  );
  const [statusFilter, setStatusFilter] = useState<ConversationStatus | "">("");
  const [assignedFilter, setAssignedFilter] = useState("");
  const [search, setSearch] = useState("");

  const [activeId, setActiveId] = useState<string | null>(deepLinkId);
  const [detail, setDetail] = useState<AdminConversationDetail | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursorCreatedAt, setCursorCreatedAt] = useState<string | null>(null);
  const [cursorId, setCursorId] = useState<string | null>(null);

  const [staffUsers, setStaffUsers] = useState<AdminUser[]>([]);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customerTyping, setCustomerTyping] = useState(false);

  const [mobileView, setMobileView] = useState<"list" | "thread">(
    deepLinkId ? "thread" : "list",
  );
  const [mobileContextOpen, setMobileContextOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const lastDeepLinkRef = useRef<string | null>(deepLinkId);

  useEffect(() => {
    if (!deepLinkId || deepLinkId === lastDeepLinkRef.current) return;
    lastDeepLinkRef.current = deepLinkId;
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      setActiveId(deepLinkId);
      setMobileView("thread");
    });
    return () => {
      alive = false;
    };
  }, [deepLinkId]);

  useEffect(() => {
    setActiveConversationId(activeId);
    return () => setActiveConversationId(null);
  }, [activeId, setActiveConversationId]);

  const typingTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  const {
    state: wsState,
    send: sendWs,
    subscribeConversation,
    unsubscribeConversation,
  } = useRealtimeConnection("admin", canRead);

  const loadSummary = useCallback(async () => {
    if (!canRead) return;
    try {
      const next = await getAdminCommunicationSummary();
      setSummary(next);
    } catch {
      /* ignore transient summary refresh failures */
    }
  }, [canRead]);

  const effectiveChannel = lockedChannel ?? channelGroup;

  const loadList = useCallback(async () => {
    if (!canRead) return;
    setLoadingList(true);
    try {
      const res = await listAdminConversations({
        channelGroup: effectiveChannel,
        status: statusFilter,
        assigned: assignedFilter || undefined,
        q: search,
        page: 1,
        pageSize: 40,
      });
      setConversations(res.items);
      setActiveId((prev) => {
        if (prev && res.items.some((c) => c.id === prev)) return prev;
        if (deepLinkId && prev === deepLinkId) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversations.");
    } finally {
      setLoadingList(false);
    }
  }, [canRead, effectiveChannel, statusFilter, assignedFilter, search, deepLinkId]);

  useEffect(() => {
    if (!canRead) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void loadSummary();
    });
    return () => {
      alive = false;
    };
  }, [canRead, loadSummary]);

  useEffect(() => {
    if (!canRead) return;
    const handle = window.setTimeout(() => {
      void loadList();
    }, 150);
    return () => window.clearTimeout(handle);
  }, [canRead, loadList]);

  useEffect(() => {
    if (!isSuperadmin) return;
    void fetchAdminUsers({ role: "staff", isActive: true, page: 1, pageSize: 100 })
      .then((res) => {
        setStaffUsers(filterAssignableStaffUsers(res.items));
      })
      .catch(() => undefined);
  }, [isSuperadmin]);

  const loadThread = useCallback(
    async (conversationId: string) => {
      setLoadingThread(true);
      setError(null);
      setCustomerTyping(false);
      try {
        const [convDetail, msgPage] = await Promise.all([
          getAdminConversationDetail(conversationId),
          listAdminMessages(conversationId, { limit: 30 }),
        ]);
        setDetail(convDetail);
        setMessages([...msgPage.items].reverse());
        setHasMore(msgPage.hasMore);
        setCursorCreatedAt(msgPage.nextBeforeCreatedAt);
        setCursorId(msgPage.nextBeforeId);
        await markAdminConversationRead(conversationId);
        setConversations((prev) =>
          prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
        );
        notifyAdminCommunicationChanged();
        void loadSummary();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not open conversation.");
      } finally {
        setLoadingThread(false);
      }
    },
    [loadSummary],
  );

  useEffect(() => {
    if (!activeId || !canRead) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void loadThread(activeId);
    });
    return () => {
      alive = false;
    };
  }, [activeId, canRead, loadThread]);

  useEffect(() => {
    if (!activeId || !canRead) return;
    subscribeConversation(activeId);
    return () => unsubscribeConversation(activeId);
  }, [activeId, canRead, subscribeConversation, unsubscribeConversation]);

  useRealtimeEvent(
    "admin",
    "message.created",
    (envelope) => {
      const incoming = parseRealtimeMessagePayload(envelope.data);
      if (!incoming) return;

      const isActive = incoming.conversationId === activeId;
      if (isActive) {
        setMessages((prev) => mergeIncomingMessage(prev, incoming));
        if (
          incoming.senderRole === "customer" ||
          incoming.senderRole === "seller" ||
          incoming.senderRole === "dropshipper"
        ) {
          setCustomerTyping(false);
          void markAdminConversationRead(incoming.conversationId);
        }
      }

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === incoming.conversationId);
        if (!exists) {
          void loadList();
          return prev;
        }
        return prev
          .map((c) => {
            if (c.id !== incoming.conversationId) return c;
            return {
              ...c,
              lastMessageAt: incoming.isInternalNote ? c.lastMessageAt : incoming.createdAt,
              lastMessagePreview: incoming.isInternalNote
                ? c.lastMessagePreview
                : incoming.body ||
                  (incoming.attachmentUrl ? "[Image attachment]" : c.lastMessagePreview),
              unreadCount: isActive ? 0 : c.unreadCount + 1,
            };
          })
          .sort(
            (a, b) =>
              Date.parse(b.lastMessageAt || b.createdAt) -
              Date.parse(a.lastMessageAt || a.createdAt),
          );
      });
      void loadSummary();
    },
    canRead,
  );

  useRealtimeEvent(
    "admin",
    "conversation.updated",
    () => {
      void loadSummary();
      void loadList();
      if (activeId) {
        void getAdminConversationDetail(activeId)
          .then(setDetail)
          .catch(() => undefined);
      }
    },
    canRead,
  );

  useRealtimeEvent(
    "admin",
    "presence.updated",
    (envelope) => {
      const update = parseRealtimePresencePayload(envelope.data);
      if (!update) return;
      setConversations((prev) =>
        prev.map((c) => {
          const primary = primaryParticipant(c).participant;
          if (!primary || primary.id !== update.userId) return c;
          return {
            ...c,
            isOnline: update.isOnline,
            lastSeenAt: update.lastSeenAt ?? c.lastSeenAt,
          };
        }),
      );
      setDetail((prev) => {
        if (!prev) return prev;
        const primary = primaryParticipant(prev).participant;
        const matchesPrimary = primary?.id === update.userId;
        const matchesCustomer = prev.customerId === update.userId;
        if (!matchesPrimary && !matchesCustomer) return prev;
        return {
          ...prev,
          isOnline: matchesPrimary ? update.isOnline : prev.isOnline,
          customerIsOnline: matchesCustomer ? update.isOnline : prev.customerIsOnline,
          lastSeenAt: matchesPrimary ? (update.lastSeenAt ?? prev.lastSeenAt) : prev.lastSeenAt,
        };
      });
    },
    canRead,
  );

  useRealtimeEvent(
    "admin",
    "typing",
    (envelope) => {
      const data = envelope.data;
      if (!data || !activeId || data.conversation_id !== activeId) return;
      if (data.scope === "customer") {
        const typing = data.is_typing !== false;
        setCustomerTyping(typing);
        if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
        if (typing) {
          typingTimerRef.current = window.setTimeout(() => setCustomerTyping(false), 3500);
        }
      }
    },
    canRead && Boolean(activeId),
  );

  if (!canRead) {
    return (
      <div className="space-y-4">
        <AdminPageHeader
          title={tx("Communication Management")}
          description={tx("Live customer, seller, and dropshipper messaging inbox.")}
        />
        <AdminNotice tone="warning">
          {tx("You do not have permission to access Communication Management. Ask a Superadmin to grant access under Roles & Permissions.")}
        </AdminNotice>
      </div>
    );
  }

  function selectConversation(id: string) {
    setActiveId(id);
    setMobileView("thread");
    setMobileContextOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("id", id);
      window.history.replaceState(null, "", url.toString());
    }
  }

  async function handleLoadOlder() {
    if (!activeId || !hasMore || loadingOlder || !cursorCreatedAt) return;
    setLoadingOlder(true);
    try {
      const page = await listAdminMessages(activeId, {
        beforeCreatedAt: cursorCreatedAt,
        beforeId: cursorId,
        limit: 30,
      });
      setMessages((prev) => prependOlderMessages(prev, page.items));
      setHasMore(page.hasMore);
      setCursorCreatedAt(page.nextBeforeCreatedAt);
      setCursorId(page.nextBeforeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  }

  async function handleUploadAttachment(file: File) {
    if (!activeId) return null;
    setUploading(true);
    setError(null);
    try {
      return await uploadAdminChatAttachment(activeId, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function handleSendMessage(payload: {
    body: string;
    attachmentUrl: string | null;
    isInternalNote: boolean;
  }): Promise<boolean> {
    if (!activeId) return false;
    setSending(true);
    setError(null);
    try {
      const sent = await sendAdminMessage(activeId, payload);
      setMessages((prev) => mergeIncomingMessage(prev, sent));
      if (!sent.isInternalNote) {
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === activeId
                ? {
                    ...c,
                    lastMessageAt: sent.createdAt,
                    lastMessagePreview: sent.body || "[Image attachment]",
                    unreadCount: 0,
                  }
                : c,
            )
            .sort(
              (a, b) =>
                Date.parse(b.lastMessageAt || b.createdAt) -
                Date.parse(a.lastMessageAt || a.createdAt),
            ),
        );
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
      return false;
    } finally {
      setSending(false);
    }
  }

  function handleTyping() {
    if (!activeId || wsState !== "connected") return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return;
    lastTypingSentRef.current = now;
    sendWs({ type: "typing", conversation_id: activeId, is_typing: true });
  }

  async function handleUpdateStatus(status: ConversationStatus) {
    if (!activeId) return;
    setUpdating(true);
    setError(null);
    try {
      const updated = await updateAdminConversation(activeId, { status });
      setDetail((prev) => (prev ? { ...prev, status: updated.status } : prev));
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, status: updated.status } : c)),
      );
      void loadSummary();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    } finally {
      setUpdating(false);
    }
  }

  async function handleAssignStaff(assignedStaffId: string | null) {
    if (!activeId) return;
    setUpdating(true);
    setError(null);
    try {
      const updated = await updateAdminConversation(activeId, { assignedStaffId });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              assignedStaffId: updated.assignedStaffId,
              assignedStaff: updated.assignedStaff,
            }
          : prev,
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeId
            ? {
                ...c,
                assignedStaffId: updated.assignedStaffId,
                assignedStaff: updated.assignedStaff,
              }
            : c,
        ),
      );
      void loadSummary();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update assignee.");
    } finally {
      setUpdating(false);
    }
  }

  const header = CHANNEL_HEADER[effectiveChannel];
  const activeDetail = activeId && detail?.id === activeId ? detail : null;
  const activeMessages = activeId ? messages : [];

  return (
    <div className="flex h-[calc(100vh-5.5rem)] min-h-[34rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Compact Workspace Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold text-slate-950 sm:text-base">
            {header.title}
          </h1>
          <p className="hidden truncate text-[11px] text-slate-500 sm:block">
            {header.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WebPushToggle scope="admin" variant="compact" />
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
              wsState === "connected"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                wsState === "connected" ? "bg-emerald-500" : "bg-amber-400",
              )}
            />
            {wsState === "connected" ? tx("Live") : tx("Sync")}
          </span>
        </div>
      </div>

      {error ? (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
          {error}
        </div>
      ) : null}

      {/* Full-Viewport 3-Pane SaaS Shell */}
      <div className="relative grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_300px]">
        <div className={cn("h-full min-h-0", mobileView === "thread" && "hidden lg:block")}>
          <ConversationListPane
            summary={summary}
            conversations={conversations}
            loading={loadingList}
            activeId={activeId}
            channelGroup={effectiveChannel}
            lockedChannel={lockedChannel}
            statusFilter={statusFilter}
            assignedFilter={assignedFilter}
            search={search}
            onChannelGroupChange={setChannelGroup}
            onStatusChange={setStatusFilter}
            onAssignedChange={setAssignedFilter}
            onSearchChange={setSearch}
            onSelect={selectConversation}
          />
        </div>

        <div className={cn("h-full min-h-0", mobileView === "list" && "hidden lg:block")}>
          <MessageThreadPane
            conversation={activeDetail}
            messages={activeMessages}
            now={nowDate}
            loading={loadingThread}
            hasMore={hasMore}
            loadingOlder={loadingOlder}
            canWrite={canWrite}
            updating={updating}
            customerTyping={customerTyping}
            sending={sending}
            uploading={uploading}
            onLoadOlder={() => void handleLoadOlder()}
            onBackMobile={() => setMobileView("list")}
            onToggleContext={() => setMobileContextOpen((v) => !v)}
            onUpdateStatus={(s) => void handleUpdateStatus(s)}
            onUploadAttachment={handleUploadAttachment}
            onSendMessage={handleSendMessage}
            onTyping={handleTyping}
          />
        </div>

        {/* Desktop Right Context Pane */}
        <div className="hidden h-full min-h-0 xl:block">
          <ContextPane
            conversation={activeDetail}
            now={nowDate}
            staffUsers={staffUsers}
            canWrite={canWrite}
            updating={updating}
            onUpdateStatus={(s) => void handleUpdateStatus(s)}
            onAssignStaff={(id) => void handleAssignStaff(id)}
          />
        </div>

        {/* Mobile / Tablet Collapsible Context Overlay */}
        {mobileContextOpen ? (
          <div className="absolute inset-y-0 right-0 z-30 w-[min(20rem,90vw)] shadow-2xl xl:hidden">
            <ContextPane
              conversation={activeDetail}
              now={nowDate}
              staffUsers={staffUsers}
              canWrite={canWrite}
              updating={updating}
              onUpdateStatus={(s) => void handleUpdateStatus(s)}
              onAssignStaff={(id) => void handleAssignStaff(id)}
              onCloseMobile={() => setMobileContextOpen(false)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function AdminCommunicationWorkspace({
  initialChannelGroup,
}: {
  initialChannelGroup?: ChannelGroup;
}) {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-5.5rem)] items-center justify-center rounded-2xl border border-slate-200 bg-white text-xs text-slate-500">
          {tx("Loading communication workspace...")}
        </div>
      }
    >
      <WorkspaceContent initialChannelGroup={initialChannelGroup} />
    </Suspense>
  );
}
