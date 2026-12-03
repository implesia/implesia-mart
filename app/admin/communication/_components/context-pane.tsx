"use client";

import Link from "next/link";
import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { ChatAvatar, ChatRoleBadge } from "@/components/realtime/chat-avatar";
import {
  formatChatTime,
  formatPresenceStatus,
  primaryParticipant,
  type AdminConversationDetail,
  type ConversationStatus,
} from "@/lib/mart-api/communication";
import { MartApiError } from "@/lib/mart-api/products";
import {
  SteadfastApiError,
  formatReturnStageMeta,
  formatSteadfastStatusMeta,
  getOrderCourierTracking,
  type OrderCourierTrackingResult,
} from "@/lib/mart-api/steadfast";
import type { AdminUser } from "@/lib/mart-api/users";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

type Props = {
  conversation: AdminConversationDetail | null;
  now?: Date;
  staffUsers: AdminUser[];
  canWrite: boolean;
  updating: boolean;
  onUpdateStatus: (status: ConversationStatus) => void;
  onAssignStaff: (staffId: string | null) => void;
  onCloseMobile?: () => void;
};

export function ContextPane({
  conversation,
  now,
  staffUsers,
  canWrite,
  updating,
  onUpdateStatus,
  onAssignStaff,
  onCloseMobile,
}: Props) {
  const { tx } = useI18n();
  const [copiedField, setCopiedField] = useState<"phone" | "email" | null>(null);

  if (!conversation) {
    return (
      <aside className="hidden h-full flex-col items-center justify-center border-l border-slate-200 bg-white p-6 text-center text-xs text-slate-400 xl:flex">
        {tx("Select a conversation to view participant &amp; order details.")}
      </aside>
    );
  }

  const { participant: person, roleLabel } = primaryParticipant(conversation);
  const isOnline = conversation.isOnline || conversation.customerIsOnline;

  async function copyContact(field: "phone" | "email", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      /* ignore clipboard failures */
    }
  }

  return (
    <aside className="flex h-full min-h-0 flex-col overflow-y-auto border-l border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {tx("Thread Context")}
        </p>
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 xl:hidden"
            aria-label={tx("Close details pane")}
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        ) : null}
      </div>

      <div className="space-y-5 p-4">
        {/* Participant Profile */}
        {person ? (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-3">
              <ChatAvatar
                name={person.fullName}
                avatarUrl={person.avatarUrl}
                size="lg"
                isOnline={isOnline}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">
                  {person.fullName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <ChatRoleBadge role={roleLabel} />
                  <span
                    className={cn(
                      "text-[10px] font-semibold",
                      isOnline ? "text-emerald-600" : "text-slate-500",
                    )}
                  >
                    {isOnline
                      ? tx("● Active now")
                      : formatPresenceStatus(false, conversation.lastSeenAt, now)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
              {person.phone ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <MaterialIcon name="call" className="text-[15px] shrink-0 text-slate-400" />
                    <span className="truncate font-medium">{person.phone}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyContact("phone", person.phone!)}
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"
                    title={tx("Copy phone number")}
                  >
                    <MaterialIcon
                      name={copiedField === "phone" ? "check" : "content_copy"}
                      className="text-[12px]"
                    />
                    {copiedField === "phone" ? tx("Copied") : tx("Copy")}
                  </button>
                </div>
              ) : null}
              {person.email ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <MaterialIcon name="mail" className="text-[15px] shrink-0 text-slate-400" />
                    <span className="truncate">{person.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyContact("email", person.email!)}
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"
                    title={tx("Copy email")}
                  >
                    <MaterialIcon
                      name={copiedField === "email" ? "check" : "content_copy"}
                      className="text-[12px]"
                    />
                    {copiedField === "email" ? tx("Copied") : tx("Copy")}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Status & Assignment Controls */}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tx("Status")}
            </label>
            <select
              disabled={!canWrite || updating}
              value={conversation.status}
              onChange={(e) => onUpdateStatus(e.target.value as ConversationStatus)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              <option value="open">{tx("Open")}</option>
              <option value="pending">{tx("Pending")}</option>
              <option value="resolved">{tx("Resolved")}</option>
              <option value="closed">{tx("Closed")}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tx("Assigned Staff")}
            </label>
            <select
              disabled={!canWrite || updating}
              value={conversation.assignedStaffId ?? ""}
              onChange={(e) => onAssignStaff(e.target.value || null)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              <option value="">{tx("Unassigned")}</option>
              {staffUsers.map((staff) => (
                <option key={staff.id} value={staff.id}>
                  {staff.fullName} ({staff.role})
                </option>
              ))}
              {conversation.assignedStaff &&
              !staffUsers.some((s) => s.id === conversation.assignedStaff?.id) ? (
                <option value={conversation.assignedStaff.id}>
                  {conversation.assignedStaff.fullName} ({conversation.assignedStaff.role})
                </option>
              ) : null}
            </select>
          </div>
        </div>

        {/* Linked Order Card */}
        {conversation.order ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tx("Linked Order")}
            </p>
            <div className="overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/50">
              <Link
                href={`/admin/orders/${encodeURIComponent(conversation.order.id)}`}
                className="block p-3 transition hover:bg-indigo-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-800">
                    #{conversation.order.number}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 ring-1 ring-indigo-200">
                    {conversation.order.status}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                  <span className="font-bold text-slate-900">
                    ৳{conversation.order.total.toLocaleString("en-US")}
                  </span>
                  <span>{formatChatTime(conversation.order.createdAt)}</span>
                </div>
              </Link>
              <LiveSteadfastPreview key={conversation.order.id} orderId={conversation.order.id} />
            </div>
          </div>
        ) : null}

        {/* Linked Product Card */}
        {conversation.product ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tx("Linked Product")}
            </p>
            <Link
              href={`/admin/products/${encodeURIComponent(conversation.product.id)}/view`}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5 transition hover:bg-slate-50"
            >
              {conversation.product.imageSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={conversation.product.imageSrc}
                  alt={conversation.product.title}
                  className="size-10 shrink-0 rounded-lg object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-800">
                  {conversation.product.title}
                </p>
                <p className="text-[11px] font-semibold text-emerald-700">
                  ৳{conversation.product.price.toLocaleString("en-US")}
                </p>
              </div>
            </Link>
          </div>
        ) : null}

        {/* Recent Customer Orders Quick List */}
        {conversation.recentOrders.length > 0 ? (
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tx("Recent Orders (")}{conversation.recentOrders.length})
            </p>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {conversation.recentOrders.map((ord) => (
                <Link
                  key={ord.id}
                  href={`/admin/orders/${encodeURIComponent(ord.id)}`}
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2 text-xs transition hover:bg-slate-50",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-800">#{ord.number}</p>
                    <p className="text-[10px] uppercase text-slate-400">{ord.status}</p>
                  </div>
                  <span className="shrink-0 font-bold text-slate-700 tabular-nums">
                    ৳{ord.total.toLocaleString("en-US")}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

const PREVIEW_TONES: Record<"emerald" | "amber" | "rose" | "indigo" | "slate", string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

function LiveSteadfastPreview({ orderId }: { orderId: string }) {
  const { tx } = useI18n();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState<OrderCourierTrackingResult | null>(null);
  const [notBooked, setNotBooked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (!nextOpen || loaded || loading) return;
    setLoading(true);
    setError(null);
    setNotBooked(false);
    try {
      const res = await getOrderCourierTracking(orderId);
      setData(res);
      setLoaded(true);
    } catch (reason: unknown) {
      setLoaded(true);
      if (reason instanceof SteadfastApiError && reason.status === 404) {
        setNotBooked(true);
      } else {
        setError(reason instanceof MartApiError ? reason.message : "Could not load tracking.");
      }
    } finally {
      setLoading(false);
    }
  }

  const statusMeta = data ? formatSteadfastStatusMeta(data.shipment.deliveryStatus) : null;
  const returnMeta = data
    ? formatReturnStageMeta(data.shipment.returnStatus, data.shipment.isReturnReceived)
    : null;

  return (
    <div className="border-t border-indigo-200/70 bg-white/80">
      <button
        type="button"
        onClick={() => void handleToggle()}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-[#0b3d39] transition hover:bg-teal-50/50"
      >
        <span className="inline-flex items-center gap-1.5">
          <MaterialIcon name="local_shipping" className="text-[14px]" />
          <span>{tx("Live Steadfast Tracking")}</span>
        </span>
        <MaterialIcon name={open ? "expand_less" : "expand_more"} className="text-[16px]" />
      </button>

      {open ? (
        <div className="border-t border-slate-100 px-3 py-2.5 text-[11px]">
          {loading ? (
            <p className="text-slate-500">{tx("Loading Steadfast tracking…")}</p>
          ) : notBooked ? (
            <p className="text-slate-500">{tx("No Steadfast shipment booked for this order yet.")}</p>
          ) : error ? (
            <p className="text-rose-600">{error}</p>
          ) : data ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1">
                {statusMeta ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
                      PREVIEW_TONES[statusMeta.tone],
                    )}
                  >
                    {statusMeta.label}
                  </span>
                ) : null}
                {returnMeta ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
                      PREVIEW_TONES[returnMeta.tone],
                    )}
                  >
                    {returnMeta.label}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>{tx("CID:")} {data.shipment.consignmentId || "—"}</span>
                <span className="font-mono font-semibold text-slate-800">
                  {data.shipment.trackingCode || "—"}
                </span>
              </div>
              {data.trackingEvents.length > 0 ? (
                <ol className="space-y-1.5 border-l border-slate-200 pl-2.5">
                  {data.trackingEvents.slice(-4).reverse().map((ev, i) => (
                    <li key={`${ev.timestamp ?? "ev"}-${i}`}>
                      <p className="font-medium text-slate-800">
                        {ev.message || ev.status || tx("Courier update")}
                      </p>
                      {ev.timestamp ? (
                        <p className="text-[10px] text-slate-400">{ev.timestamp}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="italic text-slate-400">{tx("No scan events yet.")}</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
