"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  ChatAvatar,
  ChatImageLightbox,
  ChatRoleBadge,
} from "@/components/realtime/chat-avatar";
import {
  channelTypeLabel,
  formatChatTime,
  formatPresenceStatus,
  groupThreadMessages,
  primaryParticipant,
  statusBadgeMeta,
  type AdminConversationDetail,
  type ConversationStatus,
  type MessageItem,
} from "@/lib/mart-api/communication";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const QUICK_REPLIES: Array<{ label: string; text: string }> = [
  {
    label: "Order Confirmed",
    text: "Your order has been confirmed and is now being prepared for dispatch. Thank you for shopping with Implesia Mart!",
  },
  {
    label: "Dispatched to Courier",
    text: "Your parcel has been handed over to our courier partner. You will receive delivery updates shortly.",
  },
  {
    label: "Need Order #",
    text: "Could you please share your Order Number or the phone number used during checkout so we can check this right away?",
  },
  {
    label: "Thank You",
    text: "Thank you for reaching out! Please let us know if there is anything else we can help you with.",
  },
];

type Props = {
  conversation: AdminConversationDetail | null;
  messages: MessageItem[];
  now?: Date;
  loading: boolean;
  hasMore: boolean;
  loadingOlder: boolean;
  canWrite: boolean;
  updating?: boolean;
  customerTyping: boolean;
  sending: boolean;
  uploading: boolean;
  onLoadOlder: () => void;
  onBackMobile: () => void;
  onToggleContext: () => void;
  onUpdateStatus?: (status: ConversationStatus) => void;
  onUploadAttachment: (file: File) => Promise<{ url: string; previewUrl: string } | null>;
  onSendMessage: (payload: {
    body: string;
    attachmentUrl: string | null;
    isInternalNote: boolean;
  }) => Promise<boolean>;
  onTyping: () => void;
};

export function MessageThreadPane({
  conversation,
  messages,
  now,
  loading,
  hasMore,
  loadingOlder,
  canWrite,
  updating = false,
  customerTyping,
  sending,
  uploading,
  onLoadOlder,
  onBackMobile,
  onToggleContext,
  onUpdateStatus,
  onUploadAttachment,
  onSendMessage,
  onTyping,
}: Props) {
  const { tx } = useI18n();
  const [draft, setDraft] = useState("");
  const [noteMode, setNoteMode] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<{ url: string; previewUrl: string } | null>(
    null,
  );
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => groupThreadMessages(messages), [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, customerTyping, conversation?.id]);

  if (!conversation) {
    return (
      <section className="flex h-full flex-col items-center justify-center bg-slate-50/70 p-8 text-center">
        <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-white text-slate-300 shadow-2xs ring-1 ring-slate-200/80">
          <MaterialIcon name="forum" className="text-[32px]" />
        </span>
        <p className="text-sm font-bold text-slate-800">
          {tx("Select a conversation from the inbox")}
        </p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          {tx("Reply to customers, sellers, and dropshippers in real time, paste screenshots directly, or leave private internal staff notes.")}
        </p>
      </section>
    );
  }

  const badge = statusBadgeMeta(conversation.status);
  const { participant, roleLabel } = primaryParticipant(conversation);
  const displayName = participant?.fullName || "Conversation";
  const isOnline = conversation.isOnline || conversation.customerIsOnline;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const uploaded = await onUploadAttachment(file);
    if (uploaded) setAttachment(uploaded);
  }

  async function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    if (!canWrite || uploading) return;
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    const uploaded = await onUploadAttachment(file);
    if (uploaded) setAttachment(uploaded);
  }

  async function submit() {
    if (!canWrite || sending) return;
    const body = draft.trim();
    if (!body && !attachment) return;
    const ok = await onSendMessage({
      body,
      attachmentUrl: attachment?.url ?? null,
      isInternalNote: noteMode,
    });
    if (ok) {
      setDraft("");
      setAttachment(null);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  }

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#f4f6f9]">
      {/* Messenger-Style Thread Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label={tx("Back to list")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
          </button>

          <ChatAvatar
            name={displayName}
            avatarUrl={participant?.avatarUrl}
            size="md"
            isOnline={isOnline}
          />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="truncate text-sm font-bold text-slate-900">{displayName}</h2>
              <ChatRoleBadge role={roleLabel} />
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium",
                  isOnline ? "text-emerald-600" : "text-slate-400",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isOnline ? "bg-emerald-500" : "bg-slate-300",
                  )}
                />
                {formatPresenceStatus(isOnline, conversation.lastSeenAt, now)}
              </span>
              <span className="text-slate-300">·</span>
              <span className="truncate">
                {conversation.subject || channelTypeLabel(conversation.type)}
              </span>
              {conversation.order ? (
                <Link
                  href={`/admin/orders/${encodeURIComponent(conversation.order.id)}`}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70 hover:bg-indigo-100"
                >
                  <MaterialIcon name="receipt_long" className="text-[12px]" />
                  #{conversation.order.number}
                </Link>
              ) : null}
              {conversation.product ? (
                <Link
                  href={`/admin/products/${encodeURIComponent(conversation.product.id)}/view`}
                  className="inline-flex max-w-[10rem] items-center gap-1 truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200/80"
                >
                  <MaterialIcon name="inventory_2" className="text-[12px] shrink-0" />
                  <span className="truncate">{conversation.product.title}</span>
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onUpdateStatus && canWrite ? (
            <select
              aria-label={tx("Conversation status")}
              disabled={updating}
              value={conversation.status}
              onChange={(e) => onUpdateStatus(e.target.value as ConversationStatus)}
              className={cn(
                "hidden h-7 cursor-pointer rounded-full border-0 px-2.5 text-[11px] font-bold outline-none sm:inline-block",
                badge.className,
              )}
            >
              <option value="open">{tx("Open")}</option>
              <option value="pending">{tx("Pending")}</option>
              <option value="resolved">{tx("Resolved")}</option>
              <option value="closed">{tx("Closed")}</option>
            </select>
          ) : (
            <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", badge.className)}>
              {badge.label}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleContext}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 xl:hidden"
          >
            <MaterialIcon name="info" className="text-[16px]" />
            <span className="hidden sm:inline">{tx("Details")}</span>
          </button>
        </div>
      </div>

      {/* Messenger-Style Messages Feed */}
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-4">
        {hasMore ? (
          <div className="mb-3 flex justify-center">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingOlder ? tx("Loading...") : tx("Load older messages")}
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
            {tx("Loading thread history...")}
          </div>
        ) : grouped.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
            {tx("No messages in this thread yet.")}
          </div>
        ) : (
          grouped.map((entry) => {
            if (entry.kind === "date") {
              return (
                <div key={entry.key} className="my-3 flex items-center justify-center">
                  <span className="rounded-full bg-slate-200/75 px-3 py-0.5 text-[11px] font-semibold text-slate-600">
                    {entry.label}
                  </span>
                </div>
              );
            }

            const { message: msg, isFirstInGroup, isLastInGroup, showAvatar } = entry;
            const isIncoming =
              msg.senderRole === "customer" ||
              msg.senderRole === "seller" ||
              msg.senderRole === "dropshipper";
            const isNote = msg.isInternalNote;
            const outgoing = !isIncoming || isNote;
            const senderAvatar =
              msg.senderAvatarUrl ??
              (isIncoming ? participant?.avatarUrl : conversation.assignedStaff?.avatarUrl);

            const bubbleRadius = outgoing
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
                  "group flex items-end gap-2",
                  outgoing ? "justify-end" : "justify-start",
                  isFirstInGroup ? "mt-2.5" : "mt-0.5",
                )}
              >
                {!outgoing ? (
                  <div className="w-6 shrink-0">
                    {showAvatar ? (
                      <ChatAvatar
                        name={msg.senderName || displayName}
                        avatarUrl={senderAvatar}
                        size="xs"
                      />
                    ) : null}
                  </div>
                ) : null}

                <div
                  className={cn(
                    "flex max-w-[78%] flex-col",
                    outgoing ? "items-end" : "items-start",
                  )}
                >
                  <div
                    className={cn(
                      "px-3.5 py-2 text-[13.5px] leading-relaxed shadow-2xs",
                      bubbleRadius,
                      isNote
                        ? "border border-amber-300 bg-amber-50 text-amber-950"
                        : outgoing
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-200/90 bg-white text-slate-900",
                    )}
                  >
                    {isNote ? (
                      <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        <MaterialIcon name="lock" className="text-[13px]" />
                        <span>{tx("Internal Staff Note")}</span>
                      </div>
                    ) : null}

                    {msg.attachmentUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(msg.attachmentUrl)}
                        className="mb-1.5 block overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={msg.attachmentUrl}
                          alt={tx("Chat attachment")}
                          className="max-h-60 w-auto rounded-xl object-cover transition hover:opacity-95"
                        />
                      </button>
                    ) : null}

                    {msg.body ? (
                      <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                    ) : null}
                  </div>

                  {isLastInGroup ? (
                    <span className="mt-1 px-1 text-[10px] font-medium text-slate-400">
                      {msg.senderName || msg.senderRole} · {formatChatTime(msg.createdAt)}
                    </span>
                  ) : null}
                </div>

                {outgoing ? (
                  <div className="w-6 shrink-0">
                    {showAvatar ? (
                      <ChatAvatar
                        name={msg.senderName || "Staff"}
                        avatarUrl={senderAvatar}
                        size="xs"
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}

        {/* Animated Typing Indicator beside user's mini avatar */}
        {customerTyping ? (
          <div className="mt-2 flex items-end gap-2">
            <ChatAvatar
              name={displayName}
              avatarUrl={participant?.avatarUrl}
              size="xs"
              isOnline={isOnline}
            />
            <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
              <span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-slate-400" />
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {!canWrite ? (
        <div className="border-t border-slate-200 bg-slate-100 px-4 py-3 text-center text-xs font-medium text-slate-600">
          {tx("Read-only access to Communication. Ask a Superadmin for Write permission to reply.")}
        </div>
      ) : (
        <div
          className={cn(
            "border-t transition-colors",
            noteMode ? "border-amber-300 bg-amber-50/70" : "border-slate-200 bg-white",
          )}
        >
          {/* Reply vs Internal Note + Quick Replies toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 px-3.5 py-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setNoteMode(false)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition",
                  !noteMode
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                <MaterialIcon name="reply" className="text-[15px]" />
                <span>{tx("Public Reply")}</span>
              </button>
              <button
                type="button"
                onClick={() => setNoteMode(true)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition",
                  noteMode
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                <MaterialIcon name="lock" className="text-[14px]" />
                <span>{tx("Internal Note")}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!noteMode ? (
                <button
                  type="button"
                  onClick={() => setShowQuickReplies((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition",
                    showQuickReplies
                      ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
                  )}
                >
                  <MaterialIcon name="bolt" className="text-[15px]" />
                  <span>{tx("Quick Replies")}</span>
                </button>
              ) : null}
              <span className="hidden text-[11px] text-slate-400 md:inline">
                {noteMode ? tx("Hidden from user") : tx("Ctrl+V to paste image")}
              </span>
            </div>
          </div>

          {/* Toggleable Quick Reply Chips */}
          {showQuickReplies && !noteMode ? (
            <div className="flex flex-wrap gap-1.5 border-b border-black/5 bg-slate-50/70 px-3.5 py-2">
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr.label}
                  type="button"
                  onClick={() => {
                    setDraft((prev) => (prev ? `${prev} ${qr.text}` : qr.text));
                    setShowQuickReplies(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <MaterialIcon name="add" className="text-[13px]" />
                  <span>{tx(qr.label)}</span>
                </button>
              ))}
            </div>
          ) : null}

          {attachment ? (
            <div className="flex items-center gap-2.5 border-b border-black/5 px-3.5 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachment.previewUrl}
                alt={tx("Upload preview")}
                className="size-11 rounded-lg object-cover ring-1 ring-slate-200"
              />
              <span className="flex-1 text-xs font-medium text-slate-600">
                {tx("Image attached · Ready to send")}
              </span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-rose-600"
                aria-label={tx("Remove attachment")}
              >
                <MaterialIcon name="close" className="text-[17px]" />
              </button>
            </div>
          ) : null}

          <div className="flex items-end gap-2 p-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              title={tx("Attach image")}
              aria-label={tx("Attach image")}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <MaterialIcon
                name={uploading ? "hourglass_top" : "add_photo_alternate"}
                className="text-[20px]"
              />
            </button>
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!noteMode) onTyping();
              }}
              onKeyDown={handleKeyDown}
              onPaste={(e) => void handlePaste(e)}
              maxLength={2000}
              placeholder={
                noteMode
                  ? "Write a private internal note for your team..."
                  : `Reply to ${displayName}... (Enter to send, Ctrl+V to paste image)`
              }
              className={cn(
                "max-h-36 min-h-10 flex-1 resize-none rounded-xl border px-3.5 py-2 text-sm focus:outline-none",
                noteMode
                  ? "border-amber-300 bg-white text-amber-950 placeholder:text-amber-600/70 focus:border-amber-500"
                  : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white",
              )}
            />
            <button
              type="button"
              disabled={sending || (!draft.trim() && !attachment)}
              onClick={() => void submit()}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition disabled:opacity-40",
                noteMode
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-indigo-600 hover:bg-indigo-700",
              )}
            >
              <MaterialIcon name={noteMode ? "lock" : "send"} className="text-[16px]" />
              <span>{sending ? tx("Sending...") : noteMode ? tx("Save Note") : tx("Send")}</span>
            </button>
          </div>
        </div>
      )}

      <ChatImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </section>
  );
}
