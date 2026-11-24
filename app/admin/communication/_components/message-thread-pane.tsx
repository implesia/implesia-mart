"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  channelTypeLabel,
  formatChatTime,
  statusBadgeMeta,
  type AdminConversationDetail,
  type MessageItem,
} from "@/lib/mart-api/communication";
import { cn } from "@/lib/utils";

type Props = {
  conversation: AdminConversationDetail | null;
  messages: MessageItem[];
  loading: boolean;
  hasMore: boolean;
  loadingOlder: boolean;
  canWrite: boolean;
  customerTyping: boolean;
  sending: boolean;
  uploading: boolean;
  onLoadOlder: () => void;
  onBackMobile: () => void;
  onToggleContext: () => void;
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
  loading,
  hasMore,
  loadingOlder,
  canWrite,
  customerTyping,
  sending,
  uploading,
  onLoadOlder,
  onBackMobile,
  onToggleContext,
  onUploadAttachment,
  onSendMessage,
  onTyping,
}: Props) {
  const [draft, setDraft] = useState("");
  const [noteMode, setNoteMode] = useState(false);
  const [attachment, setAttachment] = useState<{ url: string; previewUrl: string } | null>(
    null,
  );
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, customerTyping, conversation?.id]);

  if (!conversation) {
    return (
      <section className="flex h-full flex-col items-center justify-center bg-slate-50/70 p-8 text-center">
        <MaterialIcon name="forum" className="mb-3 text-[44px] text-slate-300" />
        <p className="text-sm font-bold text-slate-700">
          Select a conversation from the inbox
        </p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Respond to customers in real time, share product or delivery photos, or leave
          private internal staff notes.
        </p>
      </section>
    );
  }

  const badge = statusBadgeMeta(conversation.status);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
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
    <section className="flex h-full min-h-0 flex-col bg-slate-50/50">
      {/* Thread Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to list"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-bold text-slate-900">
                {conversation.customer?.fullName ||
                  conversation.seller?.fullName ||
                  "Conversation"}
              </h2>
              {conversation.customerIsOnline ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              ) : null}
            </div>
            <p className="truncate text-xs text-slate-500">
              {conversation.subject || channelTypeLabel(conversation.type)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold",
              badge.className,
            )}
          >
            {badge.label}
          </span>
          <button
            type="button"
            onClick={onToggleContext}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 xl:hidden"
          >
            <MaterialIcon name="info" className="text-[16px]" />
            <span>Details</span>
          </button>
        </div>
      </div>

      {/* Messages List */}
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {hasMore ? (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingOlder ? "Loading..." : "Load older messages"}
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
            Loading thread history...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
            No messages in this thread yet.
          </div>
        ) : (
          messages.map((msg) => {
            const isCustomerSide = msg.senderRole === "customer";
            const isNote = msg.isInternalNote;
            return (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col",
                  isNote
                    ? "items-end"
                    : isCustomerSide
                      ? "items-start"
                      : "items-end",
                )}
              >
                <div
                  className={cn(
                    "max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-2xs",
                    isNote
                      ? "rounded-br-sm border border-amber-300 bg-amber-50 text-amber-950"
                      : isCustomerSide
                        ? "rounded-bl-sm border border-slate-200 bg-white text-slate-900"
                        : "rounded-br-sm bg-indigo-600 text-white",
                  )}
                >
                  {isNote ? (
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                      <MaterialIcon name="lock" className="text-[13px]" />
                      <span>Internal Staff Note (Hidden from Customer)</span>
                    </div>
                  ) : null}

                  {msg.attachmentUrl ? (
                    <a
                      href={msg.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mb-2 block overflow-hidden rounded-xl"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={msg.attachmentUrl}
                        alt="Chat attachment"
                        className="max-h-60 w-auto rounded-xl object-cover"
                      />
                    </a>
                  ) : null}

                  {msg.body ? (
                    <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                  ) : null}
                </div>
                <span className="mt-1 px-1 text-[11px] text-slate-400">
                  {msg.senderName || msg.senderRole} ({msg.senderRole}) ·{" "}
                  {formatChatTime(msg.createdAt)}
                </span>
              </div>
            );
          })
        )}

        {customerTyping ? (
          <div className="flex items-center gap-1.5 text-xs italic text-indigo-600">
            <MaterialIcon name="more_horiz" className="text-[16px] animate-pulse" />
            <span>Customer is typing...</span>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {!canWrite ? (
        <div className="border-t border-slate-200 bg-slate-100 px-4 py-3 text-center text-xs font-medium text-slate-600">
          Read-only access to Communication. Ask a Superadmin for Write permission to reply.
        </div>
      ) : (
        <div
          className={cn(
            "border-t transition-colors",
            noteMode
              ? "border-amber-300 bg-amber-50/70"
              : "border-slate-200 bg-white",
          )}
        >
          {/* Reply vs Internal Staff Note Switcher */}
          <div className="flex items-center justify-between gap-2 border-b border-black/5 px-3.5 py-2">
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
                <span>Public Reply</span>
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
                <span>Internal Staff Note</span>
              </button>
            </div>
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              {noteMode
                ? "Visible only to staff"
                : "Enter to send · Shift+Enter for newline"}
            </span>
          </div>

          {attachment ? (
            <div className="flex items-center gap-2.5 border-b border-black/5 px-3.5 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachment.previewUrl}
                alt="Upload preview"
                className="size-11 rounded-lg object-cover ring-1 ring-slate-200"
              />
              <span className="flex-1 text-xs font-medium text-slate-600">
                Image attached
              </span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-rose-600"
                aria-label="Remove attachment"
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
              title="Attach image"
              aria-label="Attach image"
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
              maxLength={2000}
              placeholder={
                noteMode
                  ? "Write a private internal note for your team..."
                  : "Write a reply to the customer..."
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
              <span>{sending ? "Sending..." : noteMode ? "Save Note" : "Send"}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
