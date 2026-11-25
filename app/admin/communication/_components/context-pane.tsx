"use client";

import Link from "next/link";
import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  formatChatTime,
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

type Props = {
  conversation: AdminConversationDetail | null;
  staffUsers: AdminUser[];
  canWrite: boolean;
  updating: boolean;
  onUpdateStatus: (status: ConversationStatus) => void;
  onAssignStaff: (staffId: string | null) => void;
  onCloseMobile?: () => void;
};

export function ContextPane({
  conversation,
  staffUsers,
  canWrite,
  updating,
  onUpdateStatus,
  onAssignStaff,
  onCloseMobile,
}: Props) {
  if (!conversation) {
    return (
      <aside className="hidden h-full flex-col items-center justify-center border-l border-slate-200 bg-white p-6 text-center text-xs text-slate-400 xl:flex">
        Select a conversation to view customer & order details.
      </aside>
    );
  }

  const person = conversation.customer ?? conversation.seller;

  return (
    <aside className="flex h-full min-h-0 flex-col overflow-y-auto border-l border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Thread Context
        </p>
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 xl:hidden"
            aria-label="Close details pane"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        ) : null}
      </div>

      <div className="space-y-5 p-4">
        {/* Customer / Participant Profile */}
        {person ? (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-3">
              {person.avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={person.avatarUrl}
                  alt={person.fullName}
                  className="size-10 rounded-full object-cover ring-2 ring-white"
                />
              ) : (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                  {person.fullName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">
                  {person.fullName}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                    <MaterialIcon name="verified" className="text-[12px]" />
                    <span>Verified {person.role}</span>
                  </span>
                  {conversation.customerIsOnline ? (
                    <span className="text-[10px] font-semibold text-emerald-600">
                      ● Online
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
              {person.phone ? (
                <p className="flex items-center gap-2">
                  <MaterialIcon name="call" className="text-[15px] text-slate-400" />
                  <span className="font-medium">{person.phone}</span>
                </p>
              ) : null}
              {person.email ? (
                <p className="flex items-center gap-2 truncate">
                  <MaterialIcon name="mail" className="text-[15px] text-slate-400" />
                  <span className="truncate">{person.email}</span>
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Status & Assignment Controls */}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Status
            </label>
            <select
              disabled={!canWrite || updating}
              value={conversation.status}
              onChange={(e) => onUpdateStatus(e.target.value as ConversationStatus)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              <option value="open">Open</option>
              <option value="pending">Pending</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Assigned Staff
            </label>
            <select
              disabled={!canWrite || updating}
              value={conversation.assignedStaffId ?? ""}
              onChange={(e) => onAssignStaff(e.target.value || null)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              <option value="">Unassigned</option>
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
              Linked Order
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
              Linked Product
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
              Recent Orders ({conversation.recentOrders.length})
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
          <span>Live Steadfast Tracking</span>
        </span>
        <MaterialIcon name={open ? "expand_less" : "expand_more"} className="text-[16px]" />
      </button>

      {open ? (
        <div className="border-t border-slate-100 px-3 py-2.5 text-[11px]">
          {loading ? (
            <p className="text-slate-500">Loading Steadfast tracking…</p>
          ) : notBooked ? (
            <p className="text-slate-500">No Steadfast shipment booked for this order yet.</p>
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
                <span>CID: {data.shipment.consignmentId || "—"}</span>
                <span className="font-mono font-semibold text-slate-800">
                  {data.shipment.trackingCode || "—"}
                </span>
              </div>
              {data.trackingEvents.length > 0 ? (
                <ol className="space-y-1.5 border-l border-slate-200 pl-2.5">
                  {data.trackingEvents.slice(-4).reverse().map((ev, i) => (
                    <li key={`${ev.timestamp ?? "ev"}-${i}`}>
                      <p className="font-medium text-slate-800">
                        {ev.message || ev.status || "Courier update"}
                      </p>
                      {ev.timestamp ? (
                        <p className="text-[10px] text-slate-400">{ev.timestamp}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="italic text-slate-400">No scan events yet.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
