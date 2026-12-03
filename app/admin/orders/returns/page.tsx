"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  listAdminReturnRequests,
  reviewAdminReturnRequest,
  type AdminReturnRequestItem,
} from "@/lib/mart-api/orders";
import { useI18n } from "@/lib/i18n/provider";

const STATUS_FILTERS = ["all", "pending", "approved", "rejected", "completed"] as const;

export default function AdminReturnsQueuePage() {
  const { tx } = useI18n();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [items, setItems] = useState<AdminReturnRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await listAdminReturnRequests(statusFilter);
        if (cancelled) return;
        setItems(list);
        setNotes((prev) => {
          const next = { ...prev };
          for (const row of list) {
            if (next[row.id] === undefined) {
              next[row.id] = row.adminNote;
            }
          }
          return next;
        });
      } catch (e) {
        if (cancelled) return;
        setError(
          e instanceof Error ? e.message : "Could not load return requests.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  async function handleReview(
    row: AdminReturnRequestItem,
    nextStatus: "approved" | "rejected" | "completed",
  ) {
    setSavingId(row.id);
    setError(null);
    try {
      const updated = await reviewAdminReturnRequest(row.id, {
        status: nextStatus,
        adminNote: (notes[row.id] ?? row.adminNote ?? "").trim(),
      });
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update return request.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
            {tx("রিটার্ন ও রিপ্লেসমেন্ট কিউ")}
          </h1>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {tx(
              "গ্রাহকের রিটার্ন বা রিপ্লেসমেন্ট অনুরোধ পর্যালোচনা করুন। কোনো স্বয়ংক্রিয় রিফান্ড ইস্যু করা হয় না।",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? "bg-emerald-700 text-white"
                  : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:bg-white/5 dark:text-neutral-300"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-white/10 dark:bg-[#131c1b]">
          Loading return requests...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-white/10 dark:bg-[#131c1b]">
          {tx("কোনো রিটার্ন অনুরোধ পাওয়া যায়নি।")}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((row) => (
            <div
              key={row.id}
              className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#131c1b]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Link
                    href={`/admin/orders/${row.orderId}`}
                    className="font-mono font-bold text-emerald-700 underline hover:text-emerald-800 dark:text-emerald-400"
                  >
                    #{row.orderNumber}
                  </Link>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-neutral-700 dark:bg-white/10 dark:text-neutral-200">
                    {row.requestType}
                  </span>
                  <span className="text-neutral-500 dark:text-neutral-400">
                    {row.customerName} ({row.customerPhone})
                  </span>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    row.status === "approved" || row.status === "completed"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : row.status === "rejected"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  }`}
                >
                  {row.status}
                </span>
              </div>

              <div className="mt-3 space-y-3">
                <p className="text-sm text-neutral-800 dark:text-neutral-100">
                  {row.reason}
                </p>

                {row.photoUrls.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {row.photoUrls.map((url, idx) => (
                      <a
                        key={`${row.id}-photo-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-lg border border-neutral-200 dark:border-white/10"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Evidence ${idx + 1}`}
                          className="size-16 object-cover"
                        />
                      </a>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={notes[row.id] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                    }
                    placeholder="Admin note (visible to customer; no automatic refund)"
                    className="h-9 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-neutral-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={savingId === row.id}
                      onClick={() => void handleReview(row, "approved")}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={savingId === row.id}
                      onClick={() => void handleReview(row, "completed")}
                      className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      disabled={savingId === row.id}
                      onClick={() => void handleReview(row, "rejected")}
                      className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
