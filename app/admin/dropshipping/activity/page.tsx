"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { useI18n } from "@/lib/i18n/provider";
import {
  buildQuery,
  downloadConsoleXlsx,
  listGlobalEvents,
  type PartnerAccountEvent,
} from "@/lib/mart-api/admin-dropshipper-console";

function fmtDhaka(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function ActivityLogInner() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const searchParams = useSearchParams();

  const [eventType, setEventType] = useState(searchParams.get("event_type") ?? "all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<PartnerAccountEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      try {
        const res = await listGlobalEvents({
          event_type: eventType === "all" ? undefined : eventType,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          q: q.trim() || undefined,
          page,
          page_size: 25,
        });
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load activity log.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, eventType, dateFrom, dateTo, q, page]);

  async function handleExport() {
    setExporting(true);
    try {
      const qs = buildQuery({
        event_type: eventType === "all" ? undefined : eventType,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        q: q.trim() || undefined,
      });
      await downloadConsoleXlsx(
        `/api/v1/admin/dropshipping/console/events/export.xlsx${qs}`,
        "dropshipper-activity-log.xlsx",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view activity logs.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tx("Dropshipper Activity Log")}
        description={tx(
          "Filterable timeline of partner status changes, plan grants, expiry holds, payout account changes, and admin notes.",
        )}
        action={
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className={adminButtonClass.secondary}
          >
            {exporting ? tx("Exporting...") : tx("Export .xlsx")}
          </button>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={tx("Search shop, type, or summary...")}
          className={adminFieldClass}
        />
        <select
          value={eventType}
          onChange={(e) => {
            setEventType(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
        >
          <option value="all">{tx("All Event Types")}</option>
          <option value="plan_granted">{tx("Plan Granted")}</option>
          <option value="order_hold_started">{tx("Order Hold Started")}</option>
          <option value="order_hold_released">{tx("Order Hold Released")}</option>
          <option value="payout_account_changed">{tx("Payout Account Changed")}</option>
          <option value="admin_note_added">{tx("Admin Note Added")}</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className={adminFieldClass}
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("Loading activity log...")}
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("No account events recorded yet.")}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-4 py-3 font-semibold">{tx("Timestamp (Dhaka)")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Partner Shop")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Event")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Actor")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Summary")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                    {fmtDhaka(ev.created_at)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {ev.shop_name || "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                      {ev.event_type}
                    </code>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{ev.actor_name || tx("System")}</td>
                  <td className="px-3 py-2.5 text-slate-700">{ev.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span>
            {tx("Total:")} {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={adminButtonClass.secondary}
            >
              {tx("Previous")}
            </button>
            <span>
              {page} / {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className={adminButtonClass.secondary}
            >
              {tx("Next")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminDropshippingActivityPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <ActivityLogInner />
    </Suspense>
  );
}
