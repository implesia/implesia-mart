"use client";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { ChatAvatar, ChatRoleBadge } from "@/components/realtime/chat-avatar";
import {
  channelTypeLabel,
  formatChatTime,
  formatPresenceStatus,
  primaryParticipant,
  statusBadgeMeta,
  type AdminCommunicationSummary,
  type ChannelGroup,
  type ConversationItem,
  type ConversationStatus,
} from "@/lib/mart-api/communication";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const CHANNEL_TABS: Array<{ id: ChannelGroup; label: string }> = [
  { id: "all", label: "All" },
  { id: "customer", label: "Customers" },
  { id: "seller", label: "Sellers" },
  { id: "dropshipper", label: "Dropshippers" },
];

const STATUS_CHIPS: Array<{
  key: string;
  label: string;
  status: ConversationStatus | "";
  assigned: string;
}> = [
  { key: "all", label: "All", status: "", assigned: "" },
  { key: "open", label: "Open", status: "open", assigned: "" },
  { key: "pending", label: "Pending", status: "pending", assigned: "" },
  { key: "resolved", label: "Resolved", status: "resolved", assigned: "" },
  { key: "unassigned", label: "Unassigned", status: "", assigned: "unassigned" },
];

type Props = {
  summary: AdminCommunicationSummary | null;
  conversations: ConversationItem[];
  loading: boolean;
  activeId: string | null;
  channelGroup: ChannelGroup;
  lockedChannel?: ChannelGroup;
  statusFilter: ConversationStatus | "";
  assignedFilter: string;
  search: string;
  onChannelGroupChange: (value: ChannelGroup) => void;
  onStatusChange: (value: ConversationStatus | "") => void;
  onAssignedChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onSelect: (id: string) => void;
};

function channelUnreadCount(
  summary: AdminCommunicationSummary | null,
  channel: ChannelGroup,
): number {
  if (!summary) return 0;
  if (channel === "all") return summary.unreadConversationsCount;
  return summary.byChannel?.[channel]?.unreadConversations ?? 0;
}

function emptyStateCopy(channel: ChannelGroup, hasFilters: boolean): {
  icon: string;
  title: string;
  body: string;
} {
  if (hasFilters) {
    return {
      icon: "filter_list_off",
      title: "No matching conversations",
      body: "Try clearing your search or status filter.",
    };
  }
  if (channel === "seller") {
    return {
      icon: "storefront",
      title: "No Seller Chats yet",
      body: "Seller support and customer-to-seller conversations will appear here automatically.",
    };
  }
  if (channel === "dropshipper") {
    return {
      icon: "local_shipping",
      title: "No Dropshipper Chats yet",
      body: "Dropshipper support and customer-to-dropshipper conversations will appear here automatically.",
    };
  }
  if (channel === "customer") {
    return {
      icon: "support_agent",
      title: "No Customer Chats yet",
      body: "Customer live chat and order support threads will appear here in real time.",
    };
  }
  return {
    icon: "inbox",
    title: "Inbox is all caught up",
    body: "New customer, seller, and dropshipper conversations will appear here automatically.",
  };
}

export function ConversationListPane({
  summary,
  conversations,
  loading,
  activeId,
  channelGroup,
  lockedChannel,
  statusFilter,
  assignedFilter,
  search,
  onChannelGroupChange,
  onStatusChange,
  onAssignedChange,
  onSearchChange,
  onSelect,
}: Props) {
  const { tx } = useI18n();
  const hasFilters = Boolean(search.trim() || statusFilter || assignedFilter);
  const empty = emptyStateCopy(channelGroup, hasFilters);

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-slate-200 bg-white">
      {/* Channel Switcher Pills */}
      {!lockedChannel ? (
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2.5">
          {CHANNEL_TABS.map((tab) => {
            const active = channelGroup === tab.id;
            const unread = channelUnreadCount(summary, tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChannelGroupChange(tab.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition",
                  active
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900",
                )}
              >
                <span>{tx(tab.label)}</span>
                {unread > 0 ? (
                  <span
                    className={cn(
                      "inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums leading-4",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-indigo-600 text-white",
                    )}
                  >
                    {unread > 99 ? "99+" : unread}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Search & Status Filter Chips */}
      <div className="space-y-2 border-b border-slate-100 p-3">
        <div className="relative">
          <MaterialIcon
            name="search"
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[17px] text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tx("Search name, phone, or message...")}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {STATUS_CHIPS.map((chip) => {
            const active =
              statusFilter === chip.status && assignedFilter === chip.assigned;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  onStatusChange(chip.status);
                  onAssignedChange(chip.assigned);
                }}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900",
                )}
              >
                {tx(chip.label)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {loading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex animate-pulse items-center gap-3 rounded-xl p-2"
              >
                <div className="size-10 shrink-0 rounded-full bg-slate-200" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-2/3 rounded bg-slate-200" />
                  <div className="h-2.5 w-4/5 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <MaterialIcon name={empty.icon} className="text-[26px]" />
            </span>
            <p className="text-xs font-bold text-slate-800">{empty.title}</p>
            <p className="mt-1 max-w-[15rem] text-[11px] leading-relaxed text-slate-500">
              {empty.body}
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === activeId;
            const badge = statusBadgeMeta(conv.status);
            const { participant, roleLabel } = primaryParticipant(conv);
            const displayName = participant?.fullName || "Unknown Participant";
            const unread = conv.unreadCount > 0;

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                className={cn(
                  "flex w-full items-start gap-3 px-3.5 py-3 text-left transition",
                  active
                    ? "bg-indigo-50/85 ring-1 ring-inset ring-indigo-200/70"
                    : "hover:bg-slate-50",
                )}
              >
                <span title={formatPresenceStatus(conv.isOnline, conv.lastSeenAt)}>
                  <ChatAvatar
                    name={displayName}
                    avatarUrl={participant?.avatarUrl}
                    size="md"
                    isOnline={conv.isOnline}
                  />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "truncate text-xs text-slate-900",
                        unread ? "font-extrabold" : "font-semibold",
                      )}
                    >
                      {displayName}
                    </span>
                    <span className="shrink-0 text-[10px] font-medium text-slate-400">
                      {formatChatTime(conv.lastMessageAt || conv.createdAt)}
                    </span>
                  </div>

                  <p
                    className={cn(
                      "mt-0.5 line-clamp-1 text-[11px]",
                      unread ? "font-semibold text-slate-900" : "text-slate-500",
                    )}
                  >
                    {conv.lastMessagePreview || conv.subject || channelTypeLabel(conv.type)}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1">
                      <ChatRoleBadge role={roleLabel} className="px-1.5 text-[9px]" />
                      <span
                        className={cn(
                          "inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                          badge.className,
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>
                    {unread ? (
                      <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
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
  );
}
