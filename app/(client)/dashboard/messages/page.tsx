"use client";

import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useCustomerAuth } from "@/app/(client)/_providers/customer-auth-provider";
import {
  ChatAvatar,
  ChatImageLightbox,
  ChatRoleBadge,
} from "@/components/realtime/chat-avatar";
import { WebPushToggle } from "@/components/realtime/web-push-toggle";
import {
  createOrReuseCustomerConversation,
  formatChatTime,
  groupThreadMessages,
  listCustomerConversations,
  listCustomerMessages,
  markCustomerConversationRead,
  mergeIncomingMessage,
  notifyCustomerMessagesChanged,
  parseRealtimeMessagePayload,
  prependOlderMessages,
  resolveConversationSubject,
  sendCustomerMessage,
  statusBadgeMeta,
  uploadCustomerChatAttachment,
  type ConversationItem,
  type MessageItem,
} from "@/lib/mart-api/communication";
import { getCustomerOrders, type CustomerOrderSummary } from "@/lib/mart-api/customer";
import {
  CHAT_SOUND_CHANGED_EVENT,
  claimChatAlertMessage,
  extractConversationIdFromSearch,
  getBrowserNotificationPermission,
  installChatAudioUnlock,
  isChatSoundEnabled,
  playChatChime,
  requestBrowserNotificationPermission,
  setChatSoundEnabled,
  shouldSuppressChatAlert,
  showChatBrowserNotification,
  type BrowserNotificationPermission,
} from "@/lib/realtime/chat-sound";
import { useRealtimeConnection, useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

function CustomerMessagesContent() {
  const { tx } = useI18n();
  const searchParams = useSearchParams();
  const deepLinkId = extractConversationIdFromSearch(searchParams);
  const { customer, isAuthenticated } = useCustomerAuth();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(deepLinkId);
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(deepLinkId));
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() =>
    isChatSoundEnabled("customer"),
  );
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );

  const lastDeepLinkRef = useRef<string | null>(deepLinkId);

  useEffect(() => {
    installChatAudioUnlock();
    const onSoundChange = (event: Event) => {
      const detail = (event as CustomEvent<{ scope?: string; enabled?: boolean }>).detail;
      if (detail?.scope === "customer" && typeof detail.enabled === "boolean") {
        setSoundEnabledState(detail.enabled);
      }
    };
    window.addEventListener(CHAT_SOUND_CHANGED_EVENT, onSoundChange);
    return () => window.removeEventListener(CHAT_SOUND_CHANGED_EVENT, onSoundChange);
  }, []);

  useEffect(() => {
    if (!deepLinkId || deepLinkId === lastDeepLinkRef.current) return;
    lastDeepLinkRef.current = deepLinkId;
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      setActiveId(deepLinkId);
      setMobileShowThread(true);
    });
    return () => {
      alive = false;
    };
  }, [deepLinkId]);

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursorCreatedAt, setCursorCreatedAt] = useState<string | null>(null);
  const [cursorId, setCursorId] = useState<string | null>(null);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [attachment, setAttachment] = useState<{ url: string; previewUrl: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [staffTyping, setStaffTyping] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // "Start New Support Chat" modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [recentOrders, setRecentOrders] = useState<CustomerOrderSummary[]>([]);
  const [newSubject, setNewSubject] = useState("");
  const [newOrderId, setNewOrderId] = useState("");
  const [newInitialMessage, setNewInitialMessage] = useState("");
  const [creating, setCreating] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  const {
    state: wsState,
    send: sendWs,
    subscribeConversation,
    unsubscribeConversation,
  } = useRealtimeConnection("customer", isAuthenticated);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );
  const groupedMessages = useMemo(() => groupThreadMessages(messages), [messages]);

  const loadConversations = useCallback(
    async (selectFirstIfEmpty = false) => {
      setLoadingList(true);
      try {
        const res = await listCustomerConversations(1, 40);
        setConversations(res.items);
        if (selectFirstIfEmpty && res.items.length > 0) {
          setActiveId((prev) => prev ?? res.items[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load conversations.");
      } finally {
        setLoadingList(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void loadConversations(true);
    });
    return () => {
      alive = false;
    };
  }, [isAuthenticated, loadConversations]);

  const loadThread = useCallback(async (conversationId: string) => {
    setLoadingMessages(true);
    setError(null);
    setStaffTyping(false);
    try {
      const page = await listCustomerMessages(conversationId, { limit: 30 });
      setMessages([...page.items].reverse());
      setHasMore(page.hasMore);
      setCursorCreatedAt(page.nextBeforeCreatedAt);
      setCursorId(page.nextBeforeId);
      await markCustomerConversationRead(conversationId);
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load messages.");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (!activeId) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void loadThread(activeId);
    });
    return () => {
      alive = false;
    };
  }, [activeId, loadThread]);

  useEffect(() => {
    if (!activeId || !isAuthenticated) return;
    subscribeConversation(activeId);
    return () => unsubscribeConversation(activeId);
  }, [activeId, isAuthenticated, subscribeConversation, unsubscribeConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, staffTyping]);

  useRealtimeEvent(
    "customer",
    "message.created",
    (envelope) => {
      const incoming = parseRealtimeMessagePayload(envelope.data);
      if (!incoming || incoming.isInternalNote) return;

      const isActive = incoming.conversationId === activeId;
      if (isActive) {
        setMessages((prev) => mergeIncomingMessage(prev, incoming));
        setStaffTyping(false);
        if (incoming.senderId !== customer?.id) {
          void markCustomerConversationRead(incoming.conversationId);
          notifyCustomerMessagesChanged();
        }
      } else if (incoming.senderId !== customer?.id) {
        notifyCustomerMessagesChanged();
      }

      // Chime + background Browser Notification when not actively viewing this visible thread
      const vis =
        typeof document !== "undefined" ? document.visibilityState : "visible";
      const suppressed = shouldSuppressChatAlert({
        scope: "customer",
        conversationId: incoming.conversationId,
        senderId: incoming.senderId,
        currentUserId: customer?.id ?? null,
        senderRole: incoming.senderRole,
        isInternalNote: incoming.isInternalNote,
        visibilityState: vis,
        activeConversationId: activeId,
      });
      if (!suppressed && claimChatAlertMessage("customer", incoming.id)) {
        void playChatChime("customer");
        if (vis !== "visible") {
          const senderName = incoming.senderName?.trim() || "Implesia Support";
          const excerpt =
            incoming.body.trim().slice(0, 120) ||
            (incoming.attachmentUrl ? "Sent an image" : "New reply from support");
          showChatBrowserNotification({
            title: senderName,
            body: excerpt,
            conversationId: incoming.conversationId,
            href: `/dashboard/messages?id=${encodeURIComponent(incoming.conversationId)}`,
          });
        }
      }

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === incoming.conversationId);
        if (!exists) {
          void loadConversations(false);
          return prev;
        }
        return prev
          .map((c) => {
            if (c.id !== incoming.conversationId) return c;
            return {
              ...c,
              lastMessageAt: incoming.createdAt,
              lastMessagePreview:
                incoming.body || (incoming.attachmentUrl ? "[Image attachment]" : c.lastMessagePreview),
              unreadCount:
                isActive || incoming.senderId === customer?.id ? 0 : c.unreadCount + 1,
            };
          })
          .sort(
            (a, b) =>
              Date.parse(b.lastMessageAt || b.createdAt) -
              Date.parse(a.lastMessageAt || a.createdAt),
          );
      });
    },
    isAuthenticated,
  );

  useRealtimeEvent(
    "customer",
    "typing",
    (envelope) => {
      const data = envelope.data;
      if (!data || !activeId || data.conversation_id !== activeId) return;
      if (data.scope === "admin") {
        const typing = data.is_typing !== false;
        setStaffTyping(typing);
        if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
        if (typing) {
          typingTimerRef.current = window.setTimeout(() => setStaffTyping(false), 3500);
        }
      }
    },
    isAuthenticated && Boolean(activeId),
  );

  async function handleLoadOlder() {
    if (!activeId || !hasMore || loadingOlder || !cursorCreatedAt) return;
    setLoadingOlder(true);
    try {
      const page = await listCustomerMessages(activeId, {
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

  async function openNewChatModal() {
    setModalOpen(true);
    setNewSubject("");
    setNewOrderId("");
    setNewInitialMessage("");
    setError(null);
    if (recentOrders.length === 0) {
      try {
        const res = await getCustomerOrders({ page: 1, pageSize: 15 });
        setRecentOrders(res.items);
      } catch {
        /* Order selector stays optional if loading fails */
      }
    }
  }

  async function handleCreateConversation(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createOrReuseCustomerConversation({
        subject: newSubject.trim() || "Support Request",
        orderId: newOrderId || null,
        initialMessage: newInitialMessage.trim() || undefined,
      });
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== created.id);
        return [created, ...filtered];
      });
      setActiveId(created.id);
      setMobileShowThread(true);
      setModalOpen(false);
      notifyCustomerMessagesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create conversation.");
    } finally {
      setCreating(false);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeId) return;
    await uploadImageFile(file);
  }

  async function uploadImageFile(file: File) {
    if (!activeId) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadCustomerChatAttachment(activeId, file);
      setAttachment(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
    }
  }

  async function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    if (!activeId || uploading) return;
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    await uploadImageFile(file);
  }

  function emitTyping() {
    if (!activeId || wsState !== "connected") return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return;
    lastTypingSentRef.current = now;
    sendWs({ type: "typing", conversation_id: activeId, is_typing: true });
  }

  async function handleSend() {
    if (!activeId || sending) return;
    const body = draft.trim();
    if (!body && !attachment) return;
    setSending(true);
    setError(null);
    try {
      const sent = await sendCustomerMessage(activeId, {
        body,
        attachmentUrl: attachment?.url ?? null,
      });
      setMessages((prev) => mergeIncomingMessage(prev, sent));
      setDraft("");
      setAttachment(null);
      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === activeId
              ? {
                  ...c,
                  lastMessageAt: sent.createdAt,
                  lastMessagePreview: sent.body || "[Image attachment]",
                  status: c.status === "resolved" || c.status === "closed" ? "open" : c.status,
                }
              : c,
          )
          .sort(
            (a, b) =>
              Date.parse(b.lastMessageAt || b.createdAt) -
              Date.parse(a.lastMessageAt || a.createdAt),
          ),
      );
      notifyCustomerMessagesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#131c1b]">
        <div>
          <h2 className="text-base font-bold text-neutral-950 dark:text-white">
            {tx("Live Support Messages")}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <span
              className={cn(
                "inline-block size-2 rounded-full",
                wsState === "connected"
                  ? "bg-emerald-500"
                  : wsState === "reconnecting"
                    ? "bg-amber-400"
                    : "bg-neutral-400",
              )}
            />
            {wsState === "connected"
              ? tx("Live connection active · Messages update in real time")
              : tx("Connected via sync · Our support team replies promptly")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !isChatSoundEnabled("customer");
              setChatSoundEnabled("customer", next);
              setSoundEnabledState(next);
              if (next) void playChatChime("customer");
            }}
            title={soundEnabled ? "Mute message chime" : "Unmute message chime"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 dark:border-white/10 dark:bg-white/5 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            <MaterialIcon
              name={soundEnabled ? "volume_up" : "volume_off"}
              className="text-[16px]"
            />
            <span>{soundEnabled ? tx("Sound On") : tx("Muted")}</span>
          </button>

          {permission === "default" ? (
            <button
              type="button"
              onClick={() =>
                void requestBrowserNotificationPermission().then(setPermission)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <MaterialIcon name="notifications_active" className="text-[16px]" />
              <span>{tx("Enable Browser Alerts")}</span>
            </button>
          ) : null}

          <WebPushToggle scope="customer" variant="compact" />

          <button
            type="button"
            onClick={() => void openNewChatModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
          >
            <MaterialIcon name="add_comment" className="text-[17px]" />
            <span>{tx("Start New Support Chat")}</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {/* 2-Pane Responsive Chat Container */}
      <div className="grid min-h-[34rem] grid-cols-1 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-2xs md:grid-cols-[300px_minmax(0,1fr)] dark:border-white/10 dark:bg-[#131c1b]">
        {/* Left Conversation List */}
        <aside
          className={cn(
            "flex flex-col border-b border-neutral-100 md:border-r md:border-b-0 dark:border-white/10",
            mobileShowThread && "hidden md:flex",
          )}
        >
          <div className="border-b border-neutral-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-neutral-400 dark:border-white/10">
            {tx("Your Conversations (")}{conversations.length})
          </div>
          <div className="flex-1 divide-y divide-neutral-100 overflow-y-auto dark:divide-white/5">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                {tx("Loading conversations...")}
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <MaterialIcon
                  name="forum"
                  className="mb-2 text-[32px] text-neutral-300"
                />
                <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  {tx("No support chats yet")}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {tx("Need help with an order, delivery, or sizing? Start a chat anytime.")}
                </p>
                <button
                  type="button"
                  onClick={() => void openNewChatModal()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <MaterialIcon name="chat" className="text-[15px]" />
                  <span>{tx("Start Chat")}</span>
                </button>
              </div>
            ) : (
              conversations.map((conv) => {
                const selected = conv.id === activeId;
                const badge = statusBadgeMeta(conv.status);
                const supportName = conv.assignedStaff?.fullName || "Implesia Support";
                const unread = conv.unreadCount > 0;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveId(conv.id);
                      setMobileShowThread(true);
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3.5 text-left transition",
                      selected
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                        : "hover:bg-neutral-50 dark:hover:bg-white/[0.03]",
                    )}
                  >
                    <ChatAvatar
                      name={supportName}
                      avatarUrl={conv.assignedStaff?.avatarUrl}
                      size="md"
                      isOnline={wsState === "connected"}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-sm text-neutral-900 dark:text-white",
                            unread ? "font-extrabold" : "font-bold",
                          )}
                        >
                          {tx(resolveConversationSubject(conv))}
                        </span>
                        <span className="shrink-0 text-[11px] text-neutral-400">
                          {formatChatTime(conv.lastMessageAt || conv.createdAt)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 line-clamp-1 text-xs",
                          unread
                            ? "font-semibold text-neutral-900 dark:text-white"
                            : "text-neutral-500 dark:text-neutral-400",
                        )}
                      >
                        {conv.lastMessagePreview || tx("No messages yet")}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold",
                            badge.className,
                          )}
                        >
                          {badge.label}
                        </span>
                        {unread ? (
                          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                            {conv.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Active Thread */}
        <section
          className={cn(
            "flex min-h-[34rem] flex-col",
            !mobileShowThread && "hidden md:flex",
          )}
        >
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-neutral-500">
              <MaterialIcon name="support_agent" className="mb-2 text-[40px] text-emerald-600/50" />
              <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                {tx("Select a conversation or start a new chat")}
              </p>
              <p className="mt-1 max-w-xs text-xs">
                {tx("Messages appear in real time and you can attach photos directly.")}
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 dark:border-white/10">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 md:hidden dark:border-white/10 dark:text-neutral-300"
                    aria-label={tx("Back to conversations")}
                  >
                    <MaterialIcon name="arrow_back" className="text-[18px]" />
                  </button>
                  <ChatAvatar
                    name={activeConversation.assignedStaff?.fullName || "Implesia Support"}
                    avatarUrl={activeConversation.assignedStaff?.avatarUrl}
                    size="md"
                    isOnline={wsState === "connected"}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-sm font-bold text-neutral-950 dark:text-white">
                        {tx(resolveConversationSubject(activeConversation))}
                      </h3>
                      <ChatRoleBadge role="Staff" />
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {activeConversation.assignedStaff
                        ? `Handled by ${activeConversation.assignedStaff.fullName}`
                        : tx("Implesia Mart Support Team")}
                      {" · "}
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {wsState === "connected" ? tx("Active now") : tx("Online")}
                      </span>
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold",
                    statusBadgeMeta(activeConversation.status).className,
                  )}
                >
                  {statusBadgeMeta(activeConversation.status).label}
                </span>
              </div>

              {/* Message Feed */}
              <div className="flex flex-1 flex-col gap-1 overflow-y-auto bg-neutral-50/60 p-4 dark:bg-[#0e1514]">
                {hasMore ? (
                  <div className="mb-2 flex justify-center">
                    <button
                      type="button"
                      disabled={loadingOlder}
                      onClick={() => void handleLoadOlder()}
                      className="rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-semibold text-neutral-700 shadow-2xs transition hover:bg-neutral-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-neutral-200"
                    >
                      {loadingOlder ? tx("Loading...") : tx("Load older messages")}
                    </button>
                  </div>
                ) : null}

                {loadingMessages ? (
                  <div className="flex flex-1 items-center justify-center text-xs text-neutral-500">
                    {tx("Loading messages...")}
                  </div>
                ) : groupedMessages.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center text-xs text-neutral-500">
                    {tx("Send your first message below to connect with support.")}
                  </div>
                ) : (
                  groupedMessages.map((entry) => {
                    if (entry.kind === "date") {
                      return (
                        <div key={entry.key} className="my-2.5 flex items-center justify-center">
                          <span className="rounded-full bg-neutral-200/75 px-3 py-0.5 text-[11px] font-semibold text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                            {entry.label}
                          </span>
                        </div>
                      );
                    }
                    const { message: msg, isFirstInGroup, isLastInGroup, showAvatar } = entry;
                    const mine = msg.senderId === customer?.id;
                    const bubbleRadius = mine
                      ? cn(
                          "rounded-2xl",
                          !isFirstInGroup && "rounded-tr-md",
                          !isLastInGroup && "rounded-br-md",
                        )
                      : cn(
                          "rounded-2xl",
                          !isFirstInGroup && "rounded-tl-md",
                          !isLastInGroup && "rounded-bl-md",
                        );
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex items-end gap-2",
                          mine ? "justify-end" : "justify-start",
                          isFirstInGroup ? "mt-2.5" : "mt-0.5",
                        )}
                      >
                        {!mine ? (
                          <div className="w-6 shrink-0">
                            {showAvatar ? (
                              <ChatAvatar
                                name={msg.senderName || "Support"}
                                avatarUrl={
                                  msg.senderAvatarUrl ??
                                  activeConversation.assignedStaff?.avatarUrl
                                }
                                size="xs"
                              />
                            ) : null}
                          </div>
                        ) : null}
                        <div
                          className={cn(
                            "flex max-w-[78%] flex-col",
                            mine ? "items-end" : "items-start",
                          )}
                        >
                          <div
                            className={cn(
                              "px-3.5 py-2 text-sm leading-relaxed shadow-2xs",
                              bubbleRadius,
                              mine
                                ? "bg-emerald-700 text-white"
                                : "border border-neutral-200/80 bg-white text-neutral-900 dark:border-white/10 dark:bg-[#192423] dark:text-neutral-100",
                            )}
                          >
                            {msg.attachmentUrl ? (
                              <button
                                type="button"
                                onClick={() => setLightboxSrc(msg.attachmentUrl)}
                                className="mb-1.5 block overflow-hidden rounded-xl"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={msg.attachmentUrl}
                                  alt={tx("Message attachment")}
                                  className="max-h-56 w-auto rounded-xl object-cover"
                                />
                              </button>
                            ) : null}
                            {msg.body ? (
                              <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                            ) : null}
                          </div>
                          {isLastInGroup ? (
                            <span className="mt-1 px-1 text-[10px] text-neutral-400">
                              {mine ? tx("You") : msg.senderName || tx("Support")} ·{" "}
                              {formatChatTime(msg.createdAt)}
                            </span>
                          ) : null}
                        </div>
                        {mine ? (
                          <div className="w-6 shrink-0">
                            {showAvatar ? (
                              <ChatAvatar
                                name={customer?.fullName || "You"}
                                avatarUrl={msg.senderAvatarUrl ?? customer?.avatarUrl}
                                size="xs"
                              />
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}

                {staffTyping ? (
                  <div className="mt-2 flex items-end gap-2">
                    <ChatAvatar
                      name={activeConversation.assignedStaff?.fullName || "Support"}
                      avatarUrl={activeConversation.assignedStaff?.avatarUrl}
                      size="xs"
                      isOnline
                    />
                    <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-md border border-neutral-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-[#192423]">
                      <span className="size-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.2s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.1s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-emerald-600" />
                    </div>
                  </div>
                ) : null}
                <div ref={bottomRef} />
              </div>

              {/* Pending Image Preview */}
              {attachment ? (
                <div className="flex items-center gap-3 border-t border-neutral-100 bg-neutral-50 px-4 py-2 dark:border-white/10 dark:bg-white/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={attachment.previewUrl}
                    alt={tx("Attachment preview")}
                    className="size-12 rounded-lg object-cover ring-1 ring-neutral-200"
                  />
                  <span className="flex-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                    {tx("Image attached · Ready to send")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-200/60 hover:text-rose-600"
                    aria-label={tx("Remove attachment")}
                  >
                    <MaterialIcon name="close" className="text-[18px]" />
                  </button>
                </div>
              ) : null}

              {/* Composer */}
              <div className="flex items-end gap-2 border-t border-neutral-100 bg-white p-3 dark:border-white/10 dark:bg-[#131c1b]">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title={tx("Upload image")}
                  aria-label={tx("Upload image")}
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition hover:bg-neutral-50 disabled:opacity-40 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
                >
                  <MaterialIcon
                    name={uploading ? "hourglass_top" : "add_photo_alternate"}
                    className="text-[20px]"
                  />
                </button>
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    emitTyping();
                  }}
                  onKeyDown={handleKeyDown}
                  onPaste={(e) => void handlePaste(e)}
                  placeholder={tx("Type your message... (Enter to send, Ctrl+V to paste image)")}
                  maxLength={2000}
                  className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
                <button
                  type="button"
                  disabled={sending || (!draft.trim() && !attachment)}
                  onClick={() => void handleSend()}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-40"
                >
                  <span>{sending ? tx("Sending...") : tx("Send")}</span>
                  <MaterialIcon name="send" className="text-[16px]" />
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Start New Support Chat Modal */}
      <ChatImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tx("Start New Support Chat")}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCreateConversation}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131c1b]"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4 dark:border-white/10">
              <h3 className="text-base font-bold text-neutral-950 dark:text-white">
                {tx("Start New Support Chat")}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={tx("Close modal")}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {tx("Topic / Subject")}
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder={tx("e.g., Delivery status, size question, exchange request")}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {tx("Related Order (Optional)")}
                </label>
                <select
                  value={newOrderId}
                  onChange={(e) => setNewOrderId(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                >
                  <option value="">{tx("General inquiry (no specific order)")}</option>
                  {recentOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.number} · {o.status} {tx("· ৳")}{o.total.toLocaleString("en-US")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {tx("Message")}
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={newInitialMessage}
                  onChange={(e) => setNewInitialMessage(e.target.value)}
                  placeholder={tx("Describe how our support team can help you...")}
                  className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3.5 dark:border-white/10 dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-white/10 dark:text-neutral-300"
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={creating || !newSubject.trim()}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-40"
              >
                {creating ? tx("Starting...") : tx("Start Chat")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export default function CustomerMessagesPage() {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-8 text-center text-xs text-neutral-500">
          {tx("Loading messages...")}
        </div>
      }
    >
      <CustomerMessagesContent />
    </Suspense>
  );
}
