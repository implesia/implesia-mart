"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";

import { ChatAvatar, ChatImageLightbox } from "@/components/realtime/chat-avatar";
import {
  CUSTOMER_MESSAGES_CHANGED,
  createOrReuseCustomerConversation,
  formatChatTime,
  groupThreadMessages,
  isPartnerSupportSubject,
  listCustomerConversations,
  listCustomerMessages,
  markCustomerConversationRead,
  mergeIncomingMessage,
  notifyCustomerMessagesChanged,
  parseRealtimeMessagePayload,
  resolveConversationSubject,
  sendCustomerMessage,
  shouldShowSupportWidget,
  statusBadgeMeta,
  uploadCustomerChatAttachment,
  type ConversationItem,
  type MessageItem,
} from "@/lib/mart-api/communication";
import {
  claimChatAlertMessage,
  installChatAudioUnlock,
  playChatChime,
  shouldSuppressChatAlert,
  showChatBrowserNotification,
} from "@/lib/realtime/chat-sound";
import { useI18n } from "@/lib/i18n/provider";
import { useRealtimeConnection, useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";

import { useCustomerAuth } from "../../_providers/customer-auth-provider";
import { WhatsAppIcon } from "./brand-icons";
import { MaterialIcon } from "./material-icon";

export function SupportChatWidget({ whatsappHref }: { whatsappHref: string }) {
  const { tx } = useI18n();
  const pathname = usePathname() || "/";
  const { customer, isAuthenticated } = useCustomerAuth();
  const visible = shouldShowSupportWidget(pathname);

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [conversation, setConversation] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<{ url: string; previewUrl: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [staffTyping, setStaffTyping] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const groupedMessages = useMemo(() => groupThreadMessages(messages), [messages]);
  const [toast, setToast] = useState<{
    id: string;
    conversationId: string;
    senderName: string;
    excerpt: string;
  } | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  useEffect(() => {
    installChatAudioUnlock();
    return () => {
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const realtimeEnabled = visible && isAuthenticated;
  const {
    state: wsState,
    send: sendWs,
    subscribeConversation,
    unsubscribeConversation,
  } = useRealtimeConnection("customer", realtimeEnabled);

  const syncUnread = useCallback(() => {
    if (!isAuthenticated || !visible) return;
    void listCustomerConversations(1, 5, "customer_support")
      .then((res) => setUnreadCount(res.totalUnread))
      .catch(() => undefined);
  }, [isAuthenticated, visible]);

  useEffect(() => {
    syncUnread();
    if (!isAuthenticated || !visible) return;
    window.addEventListener(CUSTOMER_MESSAGES_CHANGED, syncUnread);
    return () => window.removeEventListener(CUSTOMER_MESSAGES_CHANGED, syncUnread);
  }, [isAuthenticated, visible, syncUnread]);

  const loadActiveChat = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listCustomerConversations(1, 10, "customer_support");
      setUnreadCount(list.totalUnread);
      const customerThreads = list.items.filter(
        (c) => c.type === "customer_support" && !isPartnerSupportSubject(c.subject),
      );
      let active =
        customerThreads.find((c) => c.status === "open" || c.status === "pending") ??
        customerThreads[0] ??
        null;
      if (!active) {
        active = await createOrReuseCustomerConversation({
          type: "customer_support",
          subject: "Live Storefront Support",
        });
      }
      setConversation(active);
      const page = await listCustomerMessages(active.id, { limit: 30 });
      setMessages([...page.items].reverse());
      if (active.unreadCount > 0) {
        await markCustomerConversationRead(active.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load support chat.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!open || !isAuthenticated) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) void loadActiveChat();
    });
    return () => {
      alive = false;
    };
  }, [open, isAuthenticated, loadActiveChat]);

  useEffect(() => {
    if (!open || !conversation || !realtimeEnabled) return;
    subscribeConversation(conversation.id);
    return () => unsubscribeConversation(conversation.id);
  }, [open, conversation, realtimeEnabled, subscribeConversation, unsubscribeConversation]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages.length, staffTyping]);

  useRealtimeEvent(
    "customer",
    "message.created",
    (envelope) => {
      const incoming = parseRealtimeMessagePayload(envelope.data);
      if (!incoming || incoming.isInternalNote) return;

      if (conversation && incoming.conversationId === conversation.id && open) {
        setMessages((prev) => mergeIncomingMessage(prev, incoming));
        setStaffTyping(false);
        if (incoming.senderId !== customer?.id) {
          void markCustomerConversationRead(conversation.id);
          notifyCustomerMessagesChanged();
        }
      } else if (incoming.senderId !== customer?.id) {
        setUnreadCount((prev) => prev + 1);
        notifyCustomerMessagesChanged();
      }

      // Smart suppression + cross-tab deduplication for chime, toast, and background notification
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
        activeConversationId: open && conversation ? conversation.id : null,
      });
      if (suppressed) return;
      if (!claimChatAlertMessage("customer", incoming.id)) return;

      void playChatChime("customer");

      const senderName = incoming.senderName?.trim() || "Implesia Support";
      const excerpt =
        incoming.body.trim().slice(0, 120) ||
        (incoming.attachmentUrl ? "Sent an image" : "New reply from support");

      if (vis !== "visible") {
        showChatBrowserNotification({
          title: senderName,
          body: excerpt,
          conversationId: incoming.conversationId,
          href: `/dashboard/messages?id=${encodeURIComponent(incoming.conversationId)}`,
        });
      }

      if (!open) {
        setToast({
          id: incoming.id,
          conversationId: incoming.conversationId,
          senderName,
          excerpt,
        });
        if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = window.setTimeout(() => setToast(null), 6000);
      }
    },
    realtimeEnabled,
  );

  useRealtimeEvent(
    "customer",
    "typing",
    (envelope) => {
      const data = envelope.data;
      if (!data || !conversation || data.conversation_id !== conversation.id) return;
      if (data.scope === "admin") {
        const isTyping = data.is_typing !== false;
        setStaffTyping(isTyping);
        if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
        if (isTyping) {
          typingTimeoutRef.current = window.setTimeout(() => setStaffTyping(false), 3500);
        }
      }
    },
    realtimeEnabled && open,
  );

  if (!visible) return null;

  async function uploadImageFile(file: File) {
    if (!conversation) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadCustomerChatAttachment(conversation.id, file);
      setAttachment(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !conversation) return;
    await uploadImageFile(file);
  }

  async function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    if (!conversation || uploading) return;
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    await uploadImageFile(file);
  }

  function emitTyping() {
    if (!conversation || wsState !== "connected") return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return;
    lastTypingSentRef.current = now;
    sendWs({ type: "typing", conversation_id: conversation.id, is_typing: true });
  }

  async function handleSend() {
    if (!conversation || sending) return;
    const body = draft.trim();
    if (!body && !attachment) return;
    setSending(true);
    setError(null);
    try {
      const created = await sendCustomerMessage(conversation.id, {
        body,
        attachmentUrl: attachment?.url ?? null,
      });
      setMessages((prev) => mergeIncomingMessage(prev, created));
      setDraft("");
      setAttachment(null);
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

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div className="pointer-events-auto relative flex flex-col items-end">
      {/* Floating Chat Drawer */}
      {open ? (
        <div
          role="dialog"
          aria-label="Live Support Chat"
          className="mb-3 flex w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-2xl shadow-black/15 dark:border-white/15 dark:bg-[#131c1b]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-emerald-700 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <ChatAvatar
                name={conversation?.assignedStaff?.fullName || "Implesia Support"}
                avatarUrl={conversation?.assignedStaff?.avatarUrl}
                size="sm"
                isOnline={wsState === "connected"}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight">
                  {conversation?.assignedStaff?.fullName || "Live Support"}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-100">
                  <span
                    className={cn(
                      "inline-block size-1.5 rounded-full",
                      wsState === "connected" ? "bg-emerald-300" : "bg-amber-300",
                    )}
                  />
                  {isAuthenticated
                    ? wsState === "connected"
                      ? "Connected · Instant replies"
                      : "Online · Support team ready"
                    : "Fast help with orders & sizing"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {isAuthenticated ? (
                <Link
                  href="/dashboard/messages"
                  onClick={() => setOpen(false)}
                  title="Open full inbox"
                  className="inline-flex size-7 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <MaterialIcon name="open_in_full" className="text-[16px]" />
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close live support chat"
                className="inline-flex size-7 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
          </div>

          {!isAuthenticated ? (
            /* Guest Quick-Action Card */
            <div className="space-y-3 p-4 text-sm">
              <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                Sign in to chat live with our support team, track order issues, and share
                photos directly in your account inbox.
              </p>
              <Link
                href={`/login?next=${encodeURIComponent(pathname)}`}
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800"
              >
                <MaterialIcon name="login" className="text-[16px]" />
                <span>Sign in for Live Support</span>
              </Link>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {whatsappHref ? (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-200 dark:hover:bg-white/5"
                  >
                    <WhatsAppIcon className="size-4 text-[#25D366]" />
                    <span>WhatsApp</span>
                  </a>
                ) : null}
                <Link
                  href="/contact-us"
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-200 dark:hover:bg-white/5",
                    !whatsappHref && "col-span-2",
                  )}
                >
                  <MaterialIcon name="mail" className="text-[16px]" />
                  <span>Contact Us</span>
                </Link>
              </div>
            </div>
          ) : (
            /* Logged-in Customer Mini Live Chat */
            <>
              {conversation ? (
                <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50/80 px-3.5 py-2 text-[11px] dark:border-white/10 dark:bg-white/[0.03]">
                  <span className="truncate font-semibold text-neutral-700 dark:text-neutral-200">
                    {tx(resolveConversationSubject(conversation))}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      statusBadgeMeta(conversation.status).className,
                    )}
                  >
                    {statusBadgeMeta(conversation.status).label}
                  </span>
                </div>
              ) : null}

              <div className="flex h-72 flex-col gap-1 overflow-y-auto bg-neutral-50/50 p-3.5 dark:bg-[#0e1514]">
                {loading ? (
                  <div className="flex flex-1 items-center justify-center text-xs text-neutral-500">
                    Loading conversation...
                  </div>
                ) : groupedMessages.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center text-center text-xs text-neutral-500">
                    <MaterialIcon
                      name="chat_bubble"
                      className="mb-1.5 text-[28px] text-emerald-600/60"
                    />
                    <p className="font-semibold text-neutral-700 dark:text-neutral-200">
                      How can we help today?
                    </p>
                    <p className="mt-0.5 text-[11px]">
                      Send a message and our team will reply right here.
                    </p>
                  </div>
                ) : (
                  groupedMessages.map((entry) => {
                    if (entry.kind === "date") {
                      return (
                        <div key={entry.key} className="my-2 flex items-center justify-center">
                          <span className="rounded-full bg-neutral-200/75 px-2.5 py-0.5 text-[10px] font-semibold text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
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
                          "flex items-end gap-1.5",
                          mine ? "justify-end" : "justify-start",
                          isFirstInGroup ? "mt-2" : "mt-0.5",
                        )}
                      >
                        {!mine ? (
                          <div className="w-6 shrink-0">
                            {showAvatar ? (
                              <ChatAvatar
                                name={msg.senderName || "Support"}
                                avatarUrl={
                                  msg.senderAvatarUrl ?? conversation?.assignedStaff?.avatarUrl
                                }
                                size="xs"
                              />
                            ) : null}
                          </div>
                        ) : null}
                        <div
                          className={cn(
                            "flex max-w-[80%] flex-col",
                            mine ? "items-end" : "items-start",
                          )}
                        >
                          <div
                            className={cn(
                              "px-3 py-2 text-xs leading-relaxed shadow-2xs",
                              bubbleRadius,
                              mine
                                ? "bg-emerald-700 text-white"
                                : "border border-neutral-200/80 bg-white text-neutral-800 dark:border-white/10 dark:bg-[#192423] dark:text-neutral-100",
                            )}
                          >
                            {msg.attachmentUrl ? (
                              <button
                                type="button"
                                onClick={() => setLightboxSrc(msg.attachmentUrl)}
                                className="mb-1.5 block overflow-hidden rounded-lg"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={msg.attachmentUrl}
                                  alt="Chat attachment"
                                  className="max-h-40 w-auto rounded-lg object-cover"
                                />
                              </button>
                            ) : null}
                            {msg.body ? (
                              <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                            ) : null}
                          </div>
                          {isLastInGroup ? (
                            <span className="mt-0.5 px-1 text-[10px] text-neutral-400">
                              {mine ? "You" : msg.senderName || "Support"} ·{" "}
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
                  <div className="mt-1.5 flex items-end gap-1.5">
                    <ChatAvatar
                      name={conversation?.assignedStaff?.fullName || "Support"}
                      avatarUrl={conversation?.assignedStaff?.avatarUrl}
                      size="xs"
                      isOnline
                    />
                    <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-md border border-neutral-200 bg-white px-2.5 py-2 dark:border-white/10 dark:bg-[#192423]">
                      <span className="size-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.2s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.1s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-emerald-600" />
                    </div>
                  </div>
                ) : null}
                <div ref={bottomRef} />
              </div>

              {error ? (
                <div className="border-t border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700">
                  {error}
                </div>
              ) : null}

              {attachment ? (
                <div className="flex items-center gap-2 border-t border-neutral-100 bg-neutral-50 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={attachment.previewUrl}
                    alt="Upload preview"
                    className="size-10 rounded-lg object-cover ring-1 ring-neutral-200"
                  />
                  <span className="flex-1 truncate text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                    Image ready to send
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="text-neutral-400 hover:text-rose-600"
                    aria-label="Remove attachment"
                  >
                    <MaterialIcon name="close" className="text-[16px]" />
                  </button>
                </div>
              ) : null}

              <div className="flex items-end gap-1.5 border-t border-neutral-100 bg-white p-2.5 dark:border-white/10 dark:bg-[#131c1b]">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || !conversation}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach image"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40 dark:hover:bg-white/10"
                >
                  <MaterialIcon
                    name={uploading ? "hourglass_top" : "image"}
                    className="text-[18px]"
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
                  placeholder="Write a message..."
                  maxLength={2000}
                  className="max-h-24 min-h-8 flex-1 resize-none rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
                <button
                  type="button"
                  disabled={sending || (!draft.trim() && !attachment)}
                  onClick={() => void handleSend()}
                  aria-label="Send message"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white transition hover:bg-emerald-800 disabled:opacity-40"
                >
                  <MaterialIcon name="send" className="text-[16px]" />
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* Non-intrusive In-App Reply Toast */}
      {!open && toast ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 flex w-[min(20rem,calc(100vw-2rem))] items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-white p-3 shadow-xl shadow-black/10 animate-in fade-in slide-in-from-bottom-2 duration-200 dark:border-emerald-800/60 dark:bg-[#131c1b]"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <MaterialIcon name="support_agent" className="text-[17px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate text-xs font-bold text-neutral-900 dark:text-white">
                {toast.senderName}
              </p>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss message alert"
                className="-mr-1 -mt-0.5 rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-white/10"
              >
                <MaterialIcon name="close" className="text-[14px]" />
              </button>
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs text-neutral-600 dark:text-neutral-300">
              {toast.excerpt}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  setOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-800"
              >
                <MaterialIcon name="chat" className="text-[13px]" />
                Open Chat
              </button>
              <Link
                href={`/dashboard/messages?id=${encodeURIComponent(toast.conversationId)}`}
                onClick={() => setToast(null)}
                className="text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Full Inbox
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Floating Launcher Button */}
      <ChatImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      <button
        type="button"
        onClick={() => {
          setToast(null);
          setOpen((prev) => !prev);
        }}
        aria-label={open ? "Close Live Support" : "Open Live Support"}
        aria-expanded={open}
        className={cn(
          "group relative flex size-12 items-center justify-center rounded-full sm:size-13",
          "bg-emerald-700 text-white shadow-[0_8px_24px_rgba(4,120,87,0.32)]",
          "ring-1 ring-black/5 transition-[transform,box-shadow] duration-200",
          "hover:-translate-y-0.5 hover:bg-emerald-800 active:scale-95",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2",
        )}
      >
        <MaterialIcon
          name={open ? "close" : "chat"}
          className="text-[22px] sm:text-[24px]"
        />
        {!open && unreadCount > 0 ? (
          <>
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 inline-flex size-5 animate-ping rounded-full bg-rose-400 opacity-75"
            />
            <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white ring-2 ring-white tabular-nums">
              {badgeText}
            </span>
          </>
        ) : null}
        <span
          className={cn(
            "pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full",
            "bg-on-surface px-3 py-1.5 text-xs font-medium text-surface-container-lowest shadow-md",
            "opacity-0 translate-x-1 transition-all duration-200",
            "group-hover:opacity-100 group-hover:translate-x-0 md:inline-block",
          )}
        >
          Live Support
        </span>
      </button>
    </div>
  );
}
