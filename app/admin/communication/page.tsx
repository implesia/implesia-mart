"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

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
  mergeIncomingMessage,
  notifyAdminCommunicationChanged,
  parseRealtimeMessagePayload,
  prependOlderMessages,
  type AdminCommunicationSummary,
  type AdminConversationDetail,
  type ConversationItem,
  type ConversationStatus,
  type ConversationType,
  type MessageItem,
} from "@/lib/mart-api/communication";
import { fetchAdminUsers, type AdminUser } from "@/lib/mart-api/users";
import { extractConversationIdFromSearch } from "@/lib/realtime/chat-sound";
import { useRealtimeConnection, useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";

import { ContextPane } from "./_components/context-pane";
import { ConversationListPane } from "./_components/conversation-list-pane";
import { MessageThreadPane } from "./_components/message-thread-pane";

function AdminCommunicationContent() {
  const searchParams = useSearchParams();
  const deepLinkId = extractConversationIdFromSearch(searchParams);
  const { canRead, canWrite, isSuperadmin } = useAdminPermissions("communication");
  const { setActiveConversationId } = useAdminChatAlerts();

  const [summary, setSummary] = useState<AdminCommunicationSummary | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [typeFilter, setTypeFilter] = useState<ConversationType | "">("");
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

  const lastDeepLinkRef = useRef<string | null>(deepLinkId);

  // React to ?id=<conversationId> deep-link navigation while already on /admin/communication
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

  // Inform global chat alerts provider which thread is actively open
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

  const loadList = useCallback(async () => {
    if (!canRead) return;
    setLoadingList(true);
    try {
      const res = await listAdminConversations({
        type: typeFilter,
        status: statusFilter,
        assigned: assignedFilter || undefined,
        q: search,
        page: 1,
        pageSize: 40,
      });
      setConversations(res.items);
      setActiveId((prev) => prev ?? (res.items[0]?.id ?? null));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversations.");
    } finally {
      setLoadingList(false);
    }
  }, [canRead, typeFilter, statusFilter, assignedFilter, search]);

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
    void fetchAdminUsers({ page: 1, pageSize: 100 })
      .then((res) => {
        setStaffUsers(res.items.filter((u) => u.isActive && u.role !== "customer"));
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
        if (incoming.senderRole === "customer") {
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
                : incoming.body || (incoming.attachmentUrl ? "[Image attachment]" : c.lastMessagePreview),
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
          title="Communication Center"
          description="Live customer support inbox and seller threads."
        />
        <AdminNotice tone="warning">
          You do not have permission to access Communication &amp; Live Chat. Ask a Superadmin
          to grant access under Roles &amp; Permissions.
        </AdminNotice>
      </div>
    );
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

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Communication Center"
        description="Real-time customer support inbox, internal staff notes, and seller-ready threads."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <WebPushToggle scope="admin" variant="compact" />
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                wsState === "connected"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-800",
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  wsState === "connected" ? "bg-emerald-500" : "bg-amber-400",
                )}
              />
              {wsState === "connected" ? "Live WebSocket" : "Sync Mode"}
            </span>
          </div>
        }
      />

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}

      {/* 3-Pane SaaS Inbox */}
      <div className="relative grid h-[calc(100vh-13.5rem)] min-h-[34rem] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_300px]">
        <div className={cn("h-full min-h-0", mobileView === "thread" && "hidden lg:block")}>
          <ConversationListPane
            summary={summary}
            conversations={conversations}
            loading={loadingList}
            activeId={activeId}
            typeFilter={typeFilter}
            statusFilter={statusFilter}
            assignedFilter={assignedFilter}
            search={search}
            onTypeChange={setTypeFilter}
            onStatusChange={setStatusFilter}
            onAssignedChange={setAssignedFilter}
            onSearchChange={setSearch}
            onSelect={(id) => {
              setActiveId(id);
              setMobileView("thread");
              setMobileContextOpen(false);
            }}
          />
        </div>

        <div className={cn("h-full min-h-0", mobileView === "list" && "hidden lg:block")}>
          <MessageThreadPane
            conversation={detail}
            messages={messages}
            loading={loadingThread}
            hasMore={hasMore}
            loadingOlder={loadingOlder}
            canWrite={canWrite}
            customerTyping={customerTyping}
            sending={sending}
            uploading={uploading}
            onLoadOlder={() => void handleLoadOlder()}
            onBackMobile={() => setMobileView("list")}
            onToggleContext={() => setMobileContextOpen((v) => !v)}
            onUploadAttachment={handleUploadAttachment}
            onSendMessage={handleSendMessage}
            onTyping={handleTyping}
          />
        </div>

        {/* Desktop Right Context Pane */}
        <div className="hidden h-full min-h-0 xl:block">
          <ContextPane
            conversation={detail}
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
              conversation={detail}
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

export default function AdminCommunicationPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Loading communication inbox...
        </div>
      }
    >
      <AdminCommunicationContent />
    </Suspense>
  );
}
