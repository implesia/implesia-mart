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
  listWalletAdjustments,
  type AdminWalletAdjustmentRow,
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

export default function AdminDropshippingWalletAdjustmentsPage() {
  const { tx } = useI18n();
  const { canRead } = useAdminPermissions("dropshipping");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminWalletAdjustmentRow[]>([]);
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
        const res = await listWalletAdjustments({ q: q.trim() || undefined, page, page_size: 25 });
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load adjustments.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, q, page]);

  async function handleExport() {
    setExporting(true);
    try {
      const qs = buildQuery({ q: q.trim() || undefined });
      await downloadConsoleXlsx(
        `/api/v1/admin/dropshipping/console/wallet-adjustments/export.xlsx${qs}`,
        "dropshipper-wallet-adjustments.xlsx",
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
        {tx("You do not have permission to view wallet adjustments.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tx("Wallet Adjustments")}
        description={tx("Audit trail of manual admin credits and debits on partner wallets.")}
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

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={tx("Search shop or note...")}
          className={`${adminFieldClass} max-w-sm`}
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("Loading wallet adjustments...")}
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tx("No manual wallet adjustments recorded.")}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-4 py-3 font-semibold">{tx("Date (Dhaka)")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Partner Shop")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Bucket")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Amount")}</th>
                <th className="px-3 py-3 font-semibold">{tx("Note")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                    {fmtDhaka(r.created_at)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {r.profile_id ? (
                      <Link
                        href={`/admin/dropshipping/partners/${r.profile_id}?tab=wallet`}
                        className="hover:underline"
                      >
                        {r.shop_name}
                      </Link>
                    ) : (
                      r.shop_name || "—"
                    )}
                  </td>
                  <td className="px-3 py-2.5 capitalize text-slate-600">{r.bucket}</td>
                  <td
                    className={`px-3 py-2.5 font-bold ${r.amount >= 0 ? "text-emerald-700" : "text-rose-700"}`}
                  >
                    {r.amount >= 0 ? "+" : ""}৳{r.amount.toLocaleString("en-US")}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{r.note || "—"}</td>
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
