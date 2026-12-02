"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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
  listPartnerPerformance,
  type PartnerPerformanceRow,
} from "@/lib/mart-api/admin-dropshipper-console";

export default function AdminDropshippingPerformanceReportPage() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState("orders_received");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<PartnerPerformanceRow[]>([]);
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
        const res = await listPartnerPerformance({
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          q: q.trim() || undefined,
          sort_by: sortBy,
          sort_dir: sortDir,
          page,
          page_size: 25,
        });
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load report.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, dateFrom, dateTo, q, sortBy, sortDir, page]);

  async function handleExport() {
    setExporting(true);
    try {
      const qs = buildQuery({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        q: q.trim() || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      await downloadConsoleXlsx(
        `/api/v1/admin/dropshipping/console/reports/performance/export.xlsx${qs}`,
        "dropshipper-partner-performance.xlsx",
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
        {tx("You do not have permission to view dropshipper reports.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tx("Partner Performance Report")}
        description={tx(
          "Compare orders received, delivered, cancelled, RTO %, gross revenue, and wallet balances across partners.",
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
          placeholder={tx("Search shop or phone...")}
          className={adminFieldClass}
        />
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
        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [sb, sd] = e.target.value.split(":");
            setSortBy(sb || "orders_received");
            setSortDir(sd === "asc" ? "asc" : "desc");
            setPage(1);
          }}
          className={adminFieldClass}
        >
          <option value="orders_received:desc">{tx("Most Orders")}</option>
          <option value="gross_revenue:desc">{tx("Highest Revenue")}</option>
          <option value="rto_rate:desc">{tx("Highest RTO %")}</option>
          <option value="cancel_rate:desc">{tx("Highest Cancel %")}</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{tx("Loading report...")}</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("No partner performance data found.")}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-4 py-3 font-semibold">{tx("Partner Shop")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Plan")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Received")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Delivered")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Cancelled")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Returned")}</th>
                <th className="px-3 py-3 font-semibold">{tx("RTO %")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Revenue")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Wallet")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.profile_id}>
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/admin/dropshipping/partners/${r.profile_id}?tab=orders`}
                      className="font-bold text-slate-900 hover:underline"
                    >
                      {r.shop_name}
                    </Link>
                    <p className="text-[11px] text-slate-500">{r.shop_phone}</p>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{r.plan_name}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{r.orders_received}</td>
                  <td className="px-3 py-2.5 text-emerald-700">{r.orders_delivered}</td>
                  <td className="px-3 py-2.5 text-amber-700">{r.orders_cancelled}</td>
                  <td className="px-3 py-2.5 text-rose-700">{r.orders_returned}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">
                    {r.rto_rate.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    ৳{r.gross_revenue.toLocaleString("en-US")}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">
                    ৳{r.available_balance.toLocaleString("en-US")}
                  </td>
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
