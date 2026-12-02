"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { useI18n } from "@/lib/i18n/provider";
import {
  buildInventoryQuery,
  confirmDropshipCatalogImport,
  downloadDropshipInventoryXlsx,
  getDemandVsStockReport,
  getHeldOrdersReport,
  getPartnerProductsReport,
  listDropshipCatalogImportBatches,
  previewDropshipCatalogImport,
  undoDropshipCatalogImportBatch,
  type CatalogImportBatch,
  type CatalogImportPreviewResponse,
  type DemandVsStockRow,
  type HeldAwaitingPartnerOrderRow,
  type PartnerProductReportRow,
} from "@/lib/mart-api/admin-dropship-inventory";
import { cn } from "@/lib/utils";

type TabId = "demand" | "partner_products" | "held" | "import";

function taka(n: number | null | undefined): string {
  if (n == null) return "—";
  return `৳${Number(n).toLocaleString("en-US")}`;
}

export default function AdminDropshipInventoryPage() {
  const { tx } = useI18n();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");

  const [tab, setTab] = useState<TabId>("demand");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);

  // Demand vs Stock state
  const [dvsDateFrom, setDvsDateFrom] = useState("");
  const [dvsDateTo, setDvsDateTo] = useState("");
  const [dvsCategory, setDvsCategory] = useState("all");
  const [dvsOnly, setDvsOnly] = useState(true);
  const [dvsLeadDays, setDvsLeadDays] = useState("7");
  const [dvsQ, setDvsQ] = useState("");
  const [dvsPage, setDvsPage] = useState(1);
  const [dvsRows, setDvsRows] = useState<DemandVsStockRow[]>([]);
  const [dvsTotal, setDvsTotal] = useState(0);
  const [dvsPages, setDvsPages] = useState(1);
  const [dvsLoading, setDvsLoading] = useState(true);

  // Partner products state
  const [ppDateFrom, setPpDateFrom] = useState("");
  const [ppDateTo, setPpDateTo] = useState("");
  const [ppQ, setPpQ] = useState("");
  const [ppPage, setPpPage] = useState(1);
  const [ppRows, setPpRows] = useState<PartnerProductReportRow[]>([]);
  const [ppTotal, setPpTotal] = useState(0);
  const [ppPages, setPpPages] = useState(1);

  // Held orders state
  const [heldQ, setHeldQ] = useState("");
  const [heldPage, setHeldPage] = useState(1);
  const [heldRows, setHeldRows] = useState<HeldAwaitingPartnerOrderRow[]>([]);
  const [heldUnitsTotal, setHeldUnitsTotal] = useState(0);
  const [heldTotal, setHeldTotal] = useState(0);
  const [heldPages, setHeldPages] = useState(1);

  // Catalog import state
  const [preview, setPreview] = useState<CatalogImportPreviewResponse | null>(null);
  const [batches, setBatches] = useState<CatalogImportBatch[]>([]);
  const [importBusy, setImportBusy] = useState(false);
  const [batchesTick, setBatchesTick] = useState(0);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 4500);
  }

  // Load Demand vs Stock
  useEffect(() => {
    if (!canRead || tab !== "demand") return;
    let active = true;
    async function load() {
      try {
        const res = await getDemandVsStockReport({
          date_from: dvsDateFrom || undefined,
          date_to: dvsDateTo || undefined,
          category: dvsCategory === "all" ? undefined : dvsCategory,
          dropship_only: dvsOnly,
          lead_days: Math.max(1, Number(dvsLeadDays) || 7),
          q: dvsQ.trim() || undefined,
          page: dvsPage,
          page_size: 25,
        });
        if (!active) return;
        setDvsRows(res.items);
        setDvsTotal(res.total);
        setDvsPages(res.pages);
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load report.");
      } finally {
        if (active) setDvsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, tab, dvsDateFrom, dvsDateTo, dvsCategory, dvsOnly, dvsLeadDays, dvsQ, dvsPage]);

  // Load Partner Products
  useEffect(() => {
    if (!canRead || tab !== "partner_products") return;
    let active = true;
    async function load() {
      try {
        const res = await getPartnerProductsReport({
          date_from: ppDateFrom || undefined,
          date_to: ppDateTo || undefined,
          q: ppQ.trim() || undefined,
          page: ppPage,
          page_size: 25,
        });
        if (!active) return;
        setPpRows(res.items);
        setPpTotal(res.total);
        setPpPages(res.pages);
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load report.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, tab, ppDateFrom, ppDateTo, ppQ, ppPage]);

  // Load Held Orders
  useEffect(() => {
    if (!canRead || tab !== "held") return;
    let active = true;
    async function load() {
      try {
        const res = await getHeldOrdersReport({
          q: heldQ.trim() || undefined,
          page: heldPage,
          page_size: 25,
        });
        if (!active) return;
        setHeldRows(res.items);
        setHeldUnitsTotal(res.total_units_held_all);
        setHeldTotal(res.total);
        setHeldPages(res.pages);
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load held orders.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, tab, heldQ, heldPage]);

  // Load Import Batches
  useEffect(() => {
    if (!canRead || tab !== "import") return;
    let active = true;
    async function load() {
      try {
        const res = await listDropshipCatalogImportBatches();
        if (active) setBatches(res.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load batches.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, tab, batchesTick]);

  async function handleExport(path: string, filename: string) {
    setExporting(true);
    setError("");
    try {
      await downloadDropshipInventoryXlsx(path, filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportBusy(true);
    setError("");
    setPreview(null);
    try {
      const res = await previewDropshipCatalogImport(file);
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed.");
    } finally {
      setImportBusy(false);
      e.target.value = "";
    }
  }

  async function handleConfirmImport() {
    if (!preview) return;
    const validRows = preview.rows
      .filter((r) => r.valid && r.product_id && r.after)
      .map((r) => ({
        product_id: r.product_id as string,
        sku: r.sku,
        allow_dropshipping: r.after!.allow_dropshipping,
        dropship_price: r.after!.dropship_price,
        min_sell_price: r.after!.min_sell_price,
        max_sell_price: r.after!.max_sell_price,
      }));
    if (validRows.length === 0) return;
    setImportBusy(true);
    setError("");
    try {
      const batch = await confirmDropshipCatalogImport({
        filename: preview.filename,
        rows: validRows,
      });
      setPreview(null);
      setBatchesTick((t) => t + 1);
      flash(`${tx("Imported")} ${batch.rows_updated} ${tx("products cleanly.")}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirm import failed.");
    } finally {
      setImportBusy(false);
    }
  }

  async function handleUndoBatch(batchId: string) {
    setImportBusy(true);
    setError("");
    try {
      await undoDropshipCatalogImportBatch(batchId);
      setBatchesTick((t) => t + 1);
      flash(tx("Import batch undone — previous catalog values restored."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Undo failed.");
    } finally {
      setImportBusy(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view dropship inventory reports.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tx("Dropship Inventory & Demand")}
        description={tx(
          "Compare partner demand against live warehouse stock, inspect held awaiting-partner orders, and bulk-update dropship catalog pricing via validated Excel.",
        )}
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            ["demand", "Demand vs Stock"],
            ["partner_products", "Partner Products"],
            ["held", "Stock Held (Awaiting Partner)"],
            ["import", "Catalog Excel Import"],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
              tab === id
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200",
            )}
          >
            {tx(label)}
          </button>
        ))}
      </div>

      {/* TAB 1: DEMAND VS STOCK */}
      {tab === "demand" ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-7">
            <input
              type="search"
              value={dvsQ}
              onChange={(e) => {
                setDvsQ(e.target.value);
                setDvsPage(1);
              }}
              placeholder={tx("Search product or SKU...")}
              className={adminFieldClass}
            />
            <input
              type="date"
              value={dvsDateFrom}
              onChange={(e) => {
                setDvsDateFrom(e.target.value);
                setDvsPage(1);
              }}
              className={adminFieldClass}
            />
            <input
              type="date"
              value={dvsDateTo}
              onChange={(e) => {
                setDvsDateTo(e.target.value);
                setDvsPage(1);
              }}
              className={adminFieldClass}
            />
            <select
              value={dvsCategory}
              onChange={(e) => {
                setDvsCategory(e.target.value);
                setDvsPage(1);
              }}
              className={adminFieldClass}
            >
              <option value="all">{tx("All Categories")}</option>
              <option value="gadget">{tx("Gadgets")}</option>
              <option value="dress">{tx("Fashion")}</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span>{tx("Lead days")}</span>
              <input
                type="number"
                min={1}
                max={90}
                value={dvsLeadDays}
                onChange={(e) => setDvsLeadDays(e.target.value)}
                className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={dvsOnly}
                onChange={(e) => {
                  setDvsOnly(e.target.checked);
                  setDvsPage(1);
                }}
                className="h-4 w-4 accent-[#0b5e56]"
              />
              {tx("Dropship only")}
            </label>
            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                const qs = buildInventoryQuery({
                  date_from: dvsDateFrom || undefined,
                  date_to: dvsDateTo || undefined,
                  category: dvsCategory === "all" ? undefined : dvsCategory,
                  dropship_only: dvsOnly,
                  lead_days: Math.max(1, Number(dvsLeadDays) || 7),
                  q: dvsQ.trim() || undefined,
                });
                void handleExport(
                  `/api/v1/admin/dropshipping/inventory/demand-vs-stock/export.xlsx${qs}`,
                  "dropship-demand-vs-stock.xlsx",
                );
              }}
              className={adminButtonClass.secondary}
            >
              {tx("Export .xlsx")}
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            {dvsLoading && dvsRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tx("Loading demand vs stock...")}
              </div>
            ) : dvsRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tx("No products match these filters.")}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-3 font-semibold">{tx("Product / SKU")}</th>
                    <th className="px-2.5 py-3 font-semibold">{tx("Partners")}</th>
                    <th className="px-2.5 py-3 font-semibold">
                      {tx("Ordered (Wait/Sent/Deliv/RTO)")}
                    </th>
                    <th className="px-2.5 py-3 font-semibold">{tx("Stock")}</th>
                    <th className="px-2.5 py-3 font-semibold">{tx("Held")}</th>
                    <th className="px-2.5 py-3 font-semibold">{tx("Available")}</th>
                    <th className="px-2.5 py-3 font-semibold">{tx("Cover (7d / 30d)")}</th>
                    <th className="px-2.5 py-3 font-semibold">{tx("Reorder")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dvsRows.map((r) => (
                    <tr key={r.product_id} className={r.low_stock_flag ? "bg-rose-50/40" : ""}>
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-slate-900">{r.title}</p>
                        <p className="font-mono text-[11px] text-slate-500">{r.sku}</p>
                      </td>
                      <td className="px-2.5 py-2.5 font-semibold text-slate-800">
                        {r.partners_listing_count}
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-700">
                        <strong>{r.units_ordered_total}</strong>{" "}
                        <span className="text-[11px] text-slate-500">
                          ({r.units_awaiting_partner}/{r.units_sent}/{r.units_delivered}/
                          {r.units_returned})
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-700">
                        {r.current_stock != null ? r.current_stock : "—"}
                      </td>
                      <td className="px-2.5 py-2.5 text-amber-700 font-semibold">
                        {r.stock_held_awaiting_partner}
                      </td>
                      <td className="px-2.5 py-2.5 font-bold text-slate-900">
                        {r.available_stock != null ? r.available_stock : "—"}
                        {r.low_stock_flag ? (
                          <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            {tx("LOW")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-600">
                        {r.days_of_cover_7d != null ? `${r.days_of_cover_7d}d` : "—"} /{" "}
                        {r.days_of_cover_30d != null ? `${r.days_of_cover_30d}d` : "—"}
                      </td>
                      <td className="px-2.5 py-2.5 font-bold text-[#0b5e56]">
                        {r.suggested_reorder_qty > 0 ? `+${r.suggested_reorder_qty}` : "0"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                {tx("Total:")} {dvsTotal}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={dvsPage <= 1}
                  onClick={() => setDvsPage((p) => Math.max(1, p - 1))}
                  className={adminButtonClass.secondary}
                >
                  {tx("Previous")}
                </button>
                <span>
                  {dvsPage} / {dvsPages}
                </span>
                <button
                  type="button"
                  disabled={dvsPage >= dvsPages}
                  onClick={() => setDvsPage((p) => Math.min(dvsPages, p + 1))}
                  className={adminButtonClass.secondary}
                >
                  {tx("Next")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: PER-PARTNER PRODUCT REPORT */}
      {tab === "partner_products" ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
            <input
              type="search"
              value={ppQ}
              onChange={(e) => {
                setPpQ(e.target.value);
                setPpPage(1);
              }}
              placeholder={tx("Search shop or product...")}
              className={adminFieldClass}
            />
            <input
              type="date"
              value={ppDateFrom}
              onChange={(e) => {
                setPpDateFrom(e.target.value);
                setPpPage(1);
              }}
              className={adminFieldClass}
            />
            <input
              type="date"
              value={ppDateTo}
              onChange={(e) => {
                setPpDateTo(e.target.value);
                setPpPage(1);
              }}
              className={adminFieldClass}
            />
            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                const qs = buildInventoryQuery({
                  date_from: ppDateFrom || undefined,
                  date_to: ppDateTo || undefined,
                  q: ppQ.trim() || undefined,
                });
                void handleExport(
                  `/api/v1/admin/dropshipping/inventory/partner-products/export.xlsx${qs}`,
                  "dropship-partner-products.xlsx",
                );
              }}
              className={adminButtonClass.secondary}
            >
              {tx("Export .xlsx")}
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            {ppRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tx("No partner product orders recorded for this range.")}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-3 font-semibold">{tx("Partner Shop")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Product")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Units")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Customer Revenue")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Wholesale")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Partner Profit")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("RTO")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ppRows.map((r, i) => (
                    <tr key={`${r.dropshipper_id}-${r.sku}-${i}`}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {r.profile_id ? (
                          <Link
                            href={`/admin/dropshipping/partners/${r.profile_id}`}
                            className="hover:underline"
                          >
                            {r.shop_name}
                          </Link>
                        ) : (
                          r.shop_name
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{r.title}</td>
                      <td className="px-3 py-2.5 font-bold text-slate-900">{r.units_ordered}</td>
                      <td className="px-3 py-2.5 text-slate-800">{taka(r.customer_revenue)}</td>
                      <td className="px-3 py-2.5 text-slate-600">{taka(r.wholesale_total)}</td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-700">
                        {taka(r.partner_profit)}
                      </td>
                      <td className="px-3 py-2.5 text-rose-700">
                        {r.rto_units} ({r.rto_rate.toFixed(1)}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                {tx("Total:")} {ppTotal}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={ppPage <= 1}
                  onClick={() => setPpPage((p) => Math.max(1, p - 1))}
                  className={adminButtonClass.secondary}
                >
                  {tx("Previous")}
                </button>
                <span>
                  {ppPage} / {ppPages}
                </span>
                <button
                  type="button"
                  disabled={ppPage >= ppPages}
                  onClick={() => setPpPage((p) => Math.min(ppPages, p + 1))}
                  className={adminButtonClass.secondary}
                >
                  {tx("Next")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: STOCK HELD BY AWAITING-PARTNER ORDERS */}
      {tab === "held" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div>
              <p className="text-xs font-semibold text-amber-800">
                {tx("Total Stock Held by Awaiting-Partner Orders")}
              </p>
              <p className="text-2xl font-black text-amber-950">
                {heldUnitsTotal} {tx("units")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={heldQ}
                onChange={(e) => {
                  setHeldQ(e.target.value);
                  setHeldPage(1);
                }}
                placeholder={tx("Search order # or shop...")}
                className={adminFieldClass}
              />
              <button
                type="button"
                disabled={exporting}
                onClick={() =>
                  void handleExport(
                    `/api/v1/admin/dropshipping/inventory/held-orders/export.xlsx${buildInventoryQuery({ q: heldQ.trim() || undefined })}`,
                    "dropship-held-awaiting-partner-orders.xlsx",
                  )
                }
                className={adminButtonClass.secondary}
              >
                {tx("Export .xlsx")}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            {heldRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tx("No stock is currently held by awaiting-partner orders.")}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-3 font-semibold">{tx("Order #")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Partner Shop")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Customer")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Units Held")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Items")}</th>
                    <th className="px-3 py-3 font-semibold">{tx("Created (Dhaka)")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {heldRows.map((h) => (
                    <tr key={h.order_id}>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0b5e56]">
                        <Link
                          href={`/admin/orders/${encodeURIComponent(h.order_number)}`}
                          className="hover:underline"
                        >
                          {h.order_number}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {h.profile_id ? (
                          <Link
                            href={`/admin/dropshipping/partners/${h.profile_id}`}
                            className="hover:underline"
                          >
                            {h.shop_name}
                          </Link>
                        ) : (
                          h.shop_name
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {h.customer_name} ({h.phone})
                      </td>
                      <td className="px-3 py-2.5 font-bold text-amber-800">
                        {h.total_units_held}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {h.items.map((it) => `${it.title} × ${it.quantity}`).join(", ")}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {formatDhakaDateTime(h.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                {tx("Total:")} {heldTotal}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={heldPage <= 1}
                  onClick={() => setHeldPage((p) => Math.max(1, p - 1))}
                  className={adminButtonClass.secondary}
                >
                  {tx("Previous")}
                </button>
                <span>
                  {heldPage} / {heldPages}
                </span>
                <button
                  type="button"
                  disabled={heldPage >= heldPages}
                  onClick={() => setHeldPage((p) => Math.min(heldPages, p + 1))}
                  className={adminButtonClass.secondary}
                >
                  {tx("Next")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 4: DROPSHIP CATALOG EXCEL IMPORT */}
      {tab === "import" ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {tx("Bulk Update Dropship Catalog via Excel")}
              </h2>
              <p className="text-xs text-slate-500">
                {tx(
                  "Download the blank .xlsx template (columns: sku, allow_dropshipping, dropship_price, min_sell_price, max_sell_price), upload to preview validation, then confirm. Every import can be undone in one click.",
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  void handleExport(
                    "/api/v1/admin/dropshipping/inventory/catalog-import/template.xlsx",
                    "dropship-catalog-template.xlsx",
                  )
                }
                className={adminButtonClass.secondary}
              >
                {tx("Download Blank Template (.xlsx)")}
              </button>

              {canWrite ? (
                <label className={`${adminButtonClass.primary} cursor-pointer`}>
                  <span>{importBusy ? tx("Validating...") : tx("Upload .xlsx to Preview")}</span>
                  <input
                    type="file"
                    accept=".xlsx"
                    disabled={importBusy}
                    onChange={(e) => void handleFileSelect(e)}
                    className="hidden"
                  />
                </label>
              ) : null}
            </div>
          </div>

          {preview ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {tx("Import Preview:")} {preview.filename}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {tx("Valid:")} <strong className="text-emerald-700">{preview.valid_rows}</strong>{" "}
                    · {tx("Invalid:")}{" "}
                    <strong className="text-rose-700">{preview.invalid_rows}</strong>
                  </p>
                </div>
                {canWrite && preview.valid_rows > 0 ? (
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={() => void handleConfirmImport()}
                    className={adminButtonClass.primary}
                  >
                    {importBusy
                      ? tx("Applying...")
                      : `${tx("Confirm")} (${preview.valid_rows} ${tx("valid rows")})`}
                  </button>
                ) : null}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">{tx("Row")}</th>
                      <th className="py-2 pr-3 font-semibold">{tx("SKU / Product")}</th>
                      <th className="py-2 pr-3 font-semibold">{tx("Before")}</th>
                      <th className="py-2 pr-3 font-semibold">{tx("After")}</th>
                      <th className="py-2 font-semibold">{tx("Validation")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rows.map((r) => (
                      <tr key={r.row_number} className={!r.valid ? "bg-rose-50/50" : ""}>
                        <td className="py-2 pr-3 text-slate-500">{r.row_number}</td>
                        <td className="py-2 pr-3">
                          <span className="font-mono font-semibold text-slate-900">{r.sku}</span>
                          {r.title ? <p className="text-[11px] text-slate-500">{r.title}</p> : null}
                        </td>
                        <td className="py-2 pr-3 text-[11px] text-slate-600">
                          {r.before
                            ? `${r.before.allow_dropshipping ? "ON" : "OFF"} · ${taka(r.before.dropship_price)} (${taka(r.before.min_sell_price)}–${taka(r.before.max_sell_price)})`
                            : "—"}
                        </td>
                        <td className="py-2 pr-3 text-[11px] font-semibold text-slate-800">
                          {r.after
                            ? `${r.after.allow_dropshipping ? "ON" : "OFF"} · ${taka(r.after.dropship_price)} (${taka(r.after.min_sell_price)}–${taka(r.after.max_sell_price)})`
                            : "—"}
                        </td>
                        <td className="py-2">
                          {r.valid ? (
                            <span className="font-semibold text-emerald-700">{tx("Valid")}</span>
                          ) : (
                            <span className="font-semibold text-rose-700">
                              {r.errors.join("; ")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* Recent Import Batches with One-Click Undo */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-bold text-slate-900">{tx("Recent Catalog Imports")}</h3>
            {batches.length === 0 ? (
              <p className="text-xs text-slate-500">{tx("No catalog imports recorded yet.")}</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">{tx("Date (Dhaka)")}</th>
                    <th className="py-2 pr-3 font-semibold">{tx("File")}</th>
                    <th className="py-2 pr-3 font-semibold">{tx("Actor")}</th>
                    <th className="py-2 pr-3 font-semibold">{tx("Rows Updated")}</th>
                    <th className="py-2 font-semibold">{tx("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {formatDhakaDateTime(b.created_at)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800">{b.filename}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{b.actor_name || "—"}</td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{b.rows_updated}</td>
                      <td className="py-2.5">
                        {b.can_undo && canWrite ? (
                          <button
                            type="button"
                            disabled={importBusy}
                            onClick={() => void handleUndoBatch(b.id)}
                            className={adminButtonClass.secondary}
                          >
                            {tx("Undo Import")}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {b.undone_at
                              ? `${tx("Undone")} (${formatDhakaDateTime(b.undone_at)})`
                              : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
