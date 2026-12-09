"use client";

import { useEffect, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useCustomerAuth } from "@/app/(client)/_providers/customer-auth-provider";
import {
  createOrReuseCustomerConversation,
  formatChatTime,
  listCustomerConversations,
  listCustomerMessages,
  markCustomerConversationRead,
  mergeIncomingMessage,
  parseRealtimeMessagePayload,
  sendCustomerMessage,
  type ConversationItem,
  type MessageItem,
} from "@/lib/mart-api/communication";
import { useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperSupportChatPage() {
  const { tx } = useI18n();
  const { customer } = useCustomerAuth();
  const { profile } = useDropshipperPortal();
  const [conversation, setConversation] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      setError("");
      try {
        // Load existing support thread via GET only — never auto-create empty conversations on visit.
        const convList = await listCustomerConversations(1, 50);
        if (!active) return;
        const existing =
          convList.items.find((item) => item.type === "dropshipper_support") ??
          convList.items.find((item) => item.type === "customer_support") ??
          null;
        if (!existing) {
          setConversation(null);
          setMessages([]);
          return;
        }
        setConversation(existing);
        const page = await listCustomerMessages(existing.id, { limit: 50 });
        if (!active) return;
        setMessages(page.items);
        if (existing.unreadCount > 0) {
          void markCustomerConversationRead(existing.id).catch(() => undefined);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to connect support chat.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [profile.shopName]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useRealtimeEvent(
    "customer",
    "message.created",
    (envelope) => {
      const incoming = parseRealtimeMessagePayload(envelope.data);
      if (!incoming || incoming.isInternalNote) return;
      if (conversation && incoming.conversationId === conversation.id) {
        setMessages((prev) => mergeIncomingMessage(prev, incoming));
        if (incoming.senderId !== customer?.id) {
          void markCustomerConversationRead(conversation.id).catch(() => undefined);
        }
      }
    },
    Boolean(conversation),
  );

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      let targetConv = conversation;
      if (!targetConv) {
        targetConv = await createOrReuseCustomerConversation({
          type: "dropshipper_support",
          subject: `${profile.shopName} — Partner Support`,
        });
        setConversation(targetConv);
      }
      const sent = await sendCustomerMessage(targetConv.id, { body: draft.trim() });
      setMessages((prev) => mergeIncomingMessage(prev, sent));
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <MaterialIcon name="support_agent" className="text-[20px]" />
          </span>
          <div>
            <h1 className="text-sm font-bold text-slate-900">{tx("Dropshipper Partner Support")}</h1>
            <p className="text-[11px] text-slate-500">
              {tx("Dedicated channel (`dropshipper_support`) · Direct line to Implesia Mart ops team")}
            </p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex-1 space-y-3 overflow-y-auto p-4 bg-slate-50/50">
        {loading ? (
          <p className="py-10 text-center text-xs text-slate-400">{tx("Connecting to support chat...")}</p>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            {tx("Start a conversation with our dropshipping operations team about orders, payouts, or catalog requests.")}
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.senderId === customer?.id;
            return (
              <div
                key={msg.id}
                className={cn("flex flex-col", mine ? "items-end" : "items-start")}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-xs",
                    mine
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-800",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                </div>
                <span className="mt-1 px-1 text-[10px] text-slate-400">
                  {mine ? tx("You") : msg.senderName || tx("Support")} · {formatChatTime(msg.createdAt)}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-slate-100 bg-white p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={tx("Type your message to partner support...")}
          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <MaterialIcon name="send" className="text-[16px]" />
          {tx("Send")}
        </button>
      </form>
    </div>
  );
}
