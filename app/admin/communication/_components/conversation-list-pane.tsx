"use client";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  channelTypeLabel,
  formatChatTime,
  statusBadgeMeta,
  type AdminCommunicationSummary,
  type ConversationItem,
  type ConversationStatus,
  type ConversationType,
} from "@/lib/mart-api/communication";
import { cn } from "@/lib/utils";

type Props = {
  summary: AdminCommunicationSummary | null;
  conversations: ConversationItem[];
  loading: boolean;
  activeId: string | null;
  typeFilter: ConversationType | "";
  statusFilter: ConversationStatus | "";
  assignedFilter: string;
  search: string;
  onTypeChange: (value: ConversationType | "") => void;
  onStatusChange: (value: ConversationStatus | "") => void;
  onAssignedChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onSelect: (id: string) => void;
};

export function ConversationListPane({
  summary,
  conversations,
  loading,
  activeId,
  typeFilter,
  statusFilter,
  assignedFilter,
  search,
  onTypeChange,
  onStatusChange,
  onAssignedChange,
  onSearchChange,
  onSelect,
}: Props) {
  const sellerSupportCount =
    summary?.byType.find((b) => b.type === "seller_support")?.total ?? 0;
  const customerSellerCount =
    summary?.byType.find((b) => b.type === "customer_seller")?.total ?? 0;

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-slate-200 bg-white">
      {/* KPI Pills */}
      <div className="grid grid-cols-3 gap-2 border-b border-slate-100 p-3">
        <button
          type="button"
          onClick={() => {
            onStatusChange(statusFilter === "open" ? "" : "open");
            onAssignedChange("");
          }}
          className={cn(
            "rounded-xl border px-2.5 py-2 text-left transition",
            statusFilter === "open"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100",
          )}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Open
          </p>
          <p className="mt-0.5 text-base font-bold tabular-nums">
            {summary?.openCount ?? 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            onAssignedChange(assignedFilter === "unassigned" ? "" : "unassigned");
            onStatusChange("");
          }}
          className={cn(
            "rounded-xl border px-2.5 py-2 text-left transition",
            assignedFilter === "unassigned"
              ? "border-amber-300 bg-amber-50 text-amber-800"
              : "border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100",
          )}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Unassigned
          </p>
          <p className="mt-0.5 text-base font-bold tabular-nums">
            {summary?.unassignedCount ?? 0}
          </p>
        </button>

        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-2.5 py-2 text-indigo-800">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
            Unread
          </p>
          <p className="mt-0.5 text-base font-bold tabular-nums">
            {summary?.unreadConversationsCount ?? 0}
          </p>
        </div>
      </div>

      {/* Channel Tabs (Seller-ready tabs appear gracefully when active or populated) */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 px-3 py-2">
        <button
          type="button"
          onClick={() => onTypeChange("")}
          className={cn(
            "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
            typeFilter === ""
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100",
          )}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => onTypeChange("customer_support")}
          className={cn(
            "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
            typeFilter === "customer_support"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100",
          )}
        >
          Customer Support
        </button>
        {sellerSupportCount > 0 || typeFilter === "seller_support" ? (
          <button
            type="button"
            onClick={() => onTypeChange("seller_support")}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
              typeFilter === "seller_support"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100",
            )}
          >
            Seller Support ({sellerSupportCount})
          </button>
        ) : null}
        {customerSellerCount > 0 || typeFilter === "customer_seller" ? (
          <button
            type="button"
            onClick={() => onTypeChange("customer_seller")}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
              typeFilter === "customer_seller"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100",
            )}
          >
            Customer ↔ Seller ({customerSellerCount})
          </button>
        ) : null}
      </div>

      {/* Search & Status Filter */}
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
            placeholder="Search customer, phone, subject..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value as ConversationStatus | "")}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="pending">Pending</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <select
            value={assignedFilter}
            onChange={(e) => onAssignedChange(e.target.value)}
            aria-label="Filter by assignment"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Assignees</option>
            <option value="me">Assigned to Me</option>
            <option value="unassigned">Unassigned</option>
            <option value="assigned">Assigned</option>
          </select>
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {loading ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Loading conversations...
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <MaterialIcon name="inbox" className="mb-2 text-[32px] text-slate-300" />
            <p className="text-xs font-semibold text-slate-700">No matching threads</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Try clearing your filters or search query.
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === activeId;
            const badge = statusBadgeMeta(conv.status);
            const displayName =
              conv.customer?.fullName || conv.seller?.fullName || "Unknown Participant";
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                className={cn(
                  "flex w-full flex-col gap-1 px-3.5 py-3 text-left transition",
                  active
                    ? "bg-indigo-50/80 ring-1 ring-inset ring-indigo-100"
                    : "hover:bg-slate-50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-900">
                    {displayName}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {formatChatTime(conv.lastMessageAt || conv.createdAt)}
                  </span>
                </div>
                <p className="truncate text-[11px] font-semibold text-slate-700">
                  {conv.subject || channelTypeLabel(conv.type)}
                </p>
                <p className="line-clamp-1 text-[11px] text-slate-500">
                  {conv.lastMessagePreview || "No public messages yet"}
                </p>
                <div className="mt-1 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold",
                        badge.className,
                      )}
                    >
                      {badge.label}
                    </span>
                    {conv.type !== "customer_support" ? (
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
                        {channelTypeLabel(conv.type)}
                      </span>
                    ) : null}
                  </div>
                  {conv.unreadCount > 0 ? (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      {conv.unreadCount}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
