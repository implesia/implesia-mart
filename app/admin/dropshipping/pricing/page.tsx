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
  applyBulkDropshipPricingRule,
  bulkToggleDropshipping,
  listCatalogChangeBatches,
  previewBulkDropshipPricingRule,
  undoCatalogChangeBatch,
  type BulkPricingPreviewResponse,
  type CatalogBatchRead,
} from "@/lib/mart-api/admin-dropship-automation";
import { listAdminCategories } from "@/lib/mart-api/categories";
import { formatTaka } from "@/lib/mart-mock/store";

type CatNode = { id: string; title?: string; name?: string; children?: CatNode[] };

function flattenCategories(nodes: CatNode[], depth = 0): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [];
  for (const n of nodes) {
    out.push({ id: n.id, label: `${"— ".repeat(depth)}${n.title ?? n.name ?? n.id}` });
    if (n.children && n.children.length > 0) {
      out.push(...flattenCategories(n.children, depth + 1));
    }
  }
  return out;
}

export default function AdminDropshippingPricingPage() {
  const { tx } = useI18n();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");

  const [categories, setCategories] = useState<{ id: string; label: string }[]>([]);
  const [batches, setBatches] = useState<CatalogBatchRead[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [productIdsText, setProductIdsText] = useState("");
  const [mode, setMode] = useState<"cost_plus_percent" | "retail_minus_percent">(
    "cost_plus_percent",
  );
  const [wholesalePercent, setWholesalePercent] = useState(20);
  const [minSellPercent, setMinSellPercent] = useState<string>("90");
  const [roundTo, setRoundTo] = useState<1 | 5 | 10 | 50 | 100>(10);
  const [enableDropshipping, setEnableDropshipping] = useState<"unchanged" | "enable" | "disable">(
    "enable",
  );

  const [preview, setPreview] = useState<BulkPricingPreviewResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function loadInitial() {
      try {
        const [cats, bList] = await Promise.all([
          listAdminCategories(),
          listCatalogChangeBatches(),
        ]);
        if (!active) return;
        setCategories(flattenCategories(cats));
        setBatches(bList);
      } catch {
        /* non-blocking */
      }
    }
    void loadInitial();
    return () => {
      active = false;
    };
  }, [canRead]);

  function parsedIds(): string[] | undefined {
    const ids = productIdsText
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return ids.length > 0 ? ids : undefined;
  }

  function buildPayload() {
    return {
      category_id: categoryId || null,
      product_ids: parsedIds(),
      wholesale_mode: mode,
      wholesale_percent: Number(wholesalePercent) || 0,
      min_sell_percent_of_retail: minSellPercent.trim() ? Number(minSellPercent) : null,
      round_to: roundTo,
      enable_dropshipping:
        enableDropshipping === "unchanged" ? null : enableDropshipping === "enable",
    };
  }

  async function refreshBatches() {
    try {
      setBatches(await listCatalogChangeBatches());
    } catch {
      /* ignore */
    }
  }

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setToast("");
    try {
      const res = await previewBulkDropshipPricingRule(buildPayload());
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleApply() {
    if (!canWrite) return;
    setBusy(true);
    setError("");
    setToast("");
    try {
      const res = await applyBulkDropshipPricingRule(buildPayload());
      setToast(
        `Applied pricing rule to ${res.updated_count} product(s). Skipped: ${res.skipped_count}.`,
      );
      setPreview(null);
      await refreshBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Apply failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkToggle(allow: boolean) {
    if (!canWrite) return;
    setBusy(true);
    setError("");
    setToast("");
    try {
      const res = await bulkToggleDropshipping({
        category_id: categoryId || null,
        product_ids: parsedIds(),
        allow_dropshipping: allow,
      });
      setToast(
        `${allow ? "Enabled" : "Disabled"} dropshipping on ${res.updated_count} product(s).`,
      );
      await refreshBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk toggle failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo(batchId: string) {
    if (!canWrite) return;
    setBusy(true);
    setError("");
    setToast("");
    try {
      const res = await undoCatalogChangeBatch(batchId);
      setToast(`Undone batch: restored ${res.updated_count} product(s) to previous values.`);
      await refreshBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Undo failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to view Dropshipping Pricing Rules.")}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={tx("Bulk Dropship Pricing Rules & Undo")}
        description={tx(
          "Price whole categories or selected products in one action, preview diffs & missing-cost warnings, and undo any batch in 1 click.",
        )}
        action={
          <Link href="/admin/dropshipping" className={adminButtonClass.secondary}>
            {tx("Back to Dropshipping")}
          </Link>
        }
      />

      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handlePreview(e)}
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-xs"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {tx("Target Category")}
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={adminFieldClass}
            >
              <option value="">{tx("— Select a category —")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {tx("Wholesale Formula")}
            </label>
            <select
              value={mode}
              onChange={(e) =>
                setMode(e.target.value as "cost_plus_percent" | "retail_minus_percent")
              }
              className={adminFieldClass}
            >
              <option value="cost_plus_percent">{tx("Cost + X%")}</option>
              <option value="retail_minus_percent">{tx("Retail - Y%")}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {mode === "cost_plus_percent" ? tx("Markup % over Cost") : tx("Discount % off Retail")}
            </label>
            <input
              type="number"
              min={0}
              max={200}
              step={0.5}
              value={wholesalePercent}
              onChange={(e) => setWholesalePercent(Number(e.target.value) || 0)}
              className={adminFieldClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {tx("Min Sell Price (% of Retail, optional)")}
            </label>
            <input
              type="number"
              min={0}
              max={200}
              step={1}
              value={minSellPercent}
              onChange={(e) => setMinSellPercent(e.target.value)}
              placeholder="90"
              className={adminFieldClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {tx("Rounding Step (৳)")}
            </label>
            <select
              value={roundTo}
              onChange={(e) => setRoundTo(Number(e.target.value) as 1 | 5 | 10 | 50 | 100)}
              className={adminFieldClass}
            >
              {[1, 5, 10, 50, 100].map((v) => (
                <option key={v} value={v}>
                  ৳{v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {tx("Dropshipping Flag")}
            </label>
            <select
              value={enableDropshipping}
              onChange={(e) =>
                setEnableDropshipping(e.target.value as "unchanged" | "enable" | "disable")
              }
              className={adminFieldClass}
            >
              <option value="enable">{tx("Enable dropshipping")}</option>
              <option value="unchanged">{tx("Keep unchanged")}</option>
              <option value="disable">{tx("Disable dropshipping")}</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-neutral-700">
              {tx("Optional Product IDs (comma or newline separated)")}
            </label>
            <textarea
              rows={2}
              value={productIdsText}
              onChange={(e) => setProductIdsText(e.target.value)}
              placeholder="uuid-1, uuid-2"
              className={adminFieldClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="submit" disabled={busy} className={adminButtonClass.primary}>
            {busy ? tx("Calculating...") : tx("Preview Diff")}
          </button>
          {canWrite ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBulkToggle(true)}
                className={adminButtonClass.secondary}
              >
                {tx("Bulk Enable Dropshipping")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBulkToggle(false)}
                className={adminButtonClass.secondary}
              >
                {tx("Bulk Disable Dropshipping")}
              </button>
            </>
          ) : null}
        </div>
      </form>

      {/* Preview Diff Table */}
      {preview ? (
        <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-neutral-900">
                {tx("Preview Diff")} ({preview.affected_count} / {preview.total_matched}{" "}
                {tx("products will update")})
              </h2>
              {preview.missing_cost_count > 0 ? (
                <p className="text-xs font-semibold text-amber-700">
                  ⚠ {preview.missing_cost_count}{" "}
                  {tx("product(s) missing cost_price — warned and skipped under Cost + X%.")}
                </p>
              ) : null}
            </div>
            {canWrite && preview.affected_count > 0 ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleApply()}
                className={adminButtonClass.primary}
              >
                {tx("Apply to")} {preview.affected_count} {tx("Products")}
              </button>
            ) : null}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50 text-neutral-500">
                  <th className="px-3 py-2">{tx("Product")}</th>
                  <th className="px-3 py-2 text-right">{tx("Cost")}</th>
                  <th className="px-3 py-2 text-right">{tx("Retail")}</th>
                  <th className="px-3 py-2 text-right">{tx("Wholesale (Old → New)")}</th>
                  <th className="px-3 py-2 text-right">{tx("Min Sell (Old → New)")}</th>
                  <th className="px-3 py-2">{tx("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {preview.rows.map((r) => (
                  <tr key={r.product_id}>
                    <td className="px-3 py-2 font-medium text-neutral-900">{r.title}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.cost_price != null ? formatTaka(r.cost_price) : "—"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatTaka(r.retail_price)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.old_dropship_price != null ? formatTaka(r.old_dropship_price) : "—"} →{" "}
                      <strong className="text-emerald-700">
                        {r.new_dropship_price != null ? formatTaka(r.new_dropship_price) : "—"}
                      </strong>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.old_min_sell_price != null ? formatTaka(r.old_min_sell_price) : "—"} →{" "}
                      <strong>
                        {r.new_min_sell_price != null ? formatTaka(r.new_min_sell_price) : "—"}
                      </strong>
                    </td>
                    <td className="px-3 py-2">
                      {r.missing_cost_warning ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          {r.skipped_reason ? tx("Skipped: Missing Cost") : tx("Warning: Missing Cost")}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {tx("Ready")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Recent Batches & One-Click Undo */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-neutral-900">
          {tx("Recent Bulk Changes & One-Click Undo")}
        </h2>
        {batches.length === 0 ? (
          <p className="text-xs text-neutral-500">{tx("No bulk pricing batches recorded yet.")}</p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {batches.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-neutral-900">{b.summary}</p>
                  <p className="text-[11px] text-neutral-500">
                    {formatDhakaDateTime(b.created_at)} · {b.affected_count} {tx("product(s)")}
                  </p>
                </div>
                {b.undone_at ? (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-600">
                    {tx("Undone")} {formatDhakaDateTime(b.undone_at)}
                  </span>
                ) : canWrite ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleUndo(b.id)}
                    className={adminButtonClass.secondary}
                  >
                    {tx("Undo Batch")}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
