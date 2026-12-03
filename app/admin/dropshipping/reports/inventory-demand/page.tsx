"use client";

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
  listInventoryDemand,
  type InventoryDemandRow,
} from "@/lib/mart-api/admin-dropshipper-console";

export default function AdminDropshippingInventoryDemandPage() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<InventoryDemandRow[]>([]);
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
        const res = await listInventoryDemand({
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
        if (active) setError(err instanceof Error ? err.message : "Failed to load report.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, dateFrom, dateTo, q, page]);

  async function handleExport() {
    setExporting(true);
    try {
      const qs = buildQuery({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        q: q.trim() || undefined,
      });
      await downloadConsoleXlsx(
        `/api/v1/admin/dropshipping/console/reports/inventory-demand/export.xlsx${qs}`,
        "dropshipper-inventory-demand.xlsx",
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
        title={tx("Dropship Inventory & Demand")}
        description={tx(
          "Top catalog products ordered by dropshippers, units demanded, gross sales, and current warehouse stock.",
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

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={tx("Search product title or slug...")}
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
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{tx("Loading report...")}</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("No dropship product demand recorded for this range.")}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-4 py-3 font-semibold">{tx("Product")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Dropship Price")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Stock Remaining")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Orders")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Units Ordered")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Gross Sales")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.product_id}>
                  <td className="px-4 py-2.5">
                    <p className="font-bold text-slate-900">{r.title}</p>
                    <p className="font-mono text-[11px] text-slate-500">{r.slug}</p>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">
                    {r.dropship_price != null
                      ? `৳${r.dropship_price.toLocaleString("en-US")}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {r.stock_quantity != null ? r.stock_quantity : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{r.orders_count}</td>
                  <td className="px-3 py-2.5 font-bold text-[#0b5e56]">{r.units_ordered}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    ৳{r.gross_sales.toLocaleString("en-US")}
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
