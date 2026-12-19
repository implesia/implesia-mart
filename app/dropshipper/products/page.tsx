"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { createDebouncedSearchRunner } from "@/lib/debounced-search";
import { validateStoreProductSellingPrice } from "@/lib/dropshipper/store-product-helpers";
import {
  deleteExternalProduct,
  getExternalProductPaginationMeta,
  listExternalProductsPage,
  updateExternalProduct,
  type ExternalProduct,
} from "@/lib/mart-api/dropshipper-hybrid";
import {
  listStoreProducts,
  publishMyStore,
  removeStoreProduct,
  updateStoreProduct,
  type DropshipperStoreProduct,
} from "@/lib/mart-api/dropshipper-store";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

type UnifiedRow = {
  id: string;
  catalogProductId?: string;
  source: "implesia" | "external";
  title: string;
  slug: string;
  imageSrc: string;
  sellingPrice: number;
  costOrWholesale: number | null;
  minSellPrice: number | null;
  maxSellPrice: number | null;
  stock: number | null;
  isActive: boolean;
  isFeatured: boolean;
  hiddenOverPlanLimit?: boolean;
};

export default function DropshipperProductsPage() {
  const { tx, locale } = useI18n();
  const { storeSlug, storePublished, subscription, setStoreState } = useDropshipperPortal();
  const [storeProducts, setStoreProducts] = useState<DropshipperStoreProduct[]>([]);
  const [externalProducts, setExternalProducts] = useState<ExternalProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const EXTERNAL_PAGE_LIMIT = 100;
  const [sourceFilter, setSourceFilter] = useState<"all" | "implesia" | "external">("all");
  const [search, setSearch] = useState("");
  const [extPage, setExtPage] = useState(1);
  const [extTotal, setExtTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [publishingStore, setPublishingStore] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState("");
  const [priceError, setPriceError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const prevSearchRef = useRef(search);

  const searchRunnerRef = useRef<ReturnType<
    typeof createDebouncedSearchRunner<
      { q?: string; page: number },
      { sp: DropshipperStoreProduct[]; ep: ExternalProduct[]; total: number }
    >
  > | null>(null);

  useEffect(() => {
    const runner = createDebouncedSearchRunner<
      { q?: string; page: number },
      { sp: DropshipperStoreProduct[]; ep: ExternalProduct[]; total: number }
    >({
      delayMs: 350,
      fetcher: async ({ q, page }, signal) => {
        setLoading(true);
        setError("");
        const [sp, ep] = await Promise.all([
          listStoreProducts(),
          listExternalProductsPage({
            q,
            page,
            limit: EXTERNAL_PAGE_LIMIT,
            signal,
          }),
        ]);
        return { sp: sp.items, ep: ep.items, total: ep.total };
      },
      onSuccess: ({ sp, ep, total }) => {
        setStoreProducts(sp);
        setExternalProducts(ep);
        setExtTotal(total);
      },
      onError: (err) => {
        setError(err instanceof Error ? err.message : "Failed to load products.");
      },
      onSettled: () => {
        setLoading(false);
      },
    });
    searchRunnerRef.current = runner;
    return () => {
      runner.cancel();
      searchRunnerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const isTyping = prevSearchRef.current !== search;
    prevSearchRef.current = search;
    searchRunnerRef.current?.schedule(
      { q: search.trim() || undefined, page: extPage },
      !isTyping,
    );
  }, [extPage, reloadTick, search]);

  const rows = useMemo<UnifiedRow[]>(() => {
    const imp: UnifiedRow[] = storeProducts.map((p) => ({
      id: p.id,
      catalogProductId: p.productId,
      source: "implesia",
      title: p.customTitle || p.title,
      slug: p.productSlug,
      imageSrc: p.imageSrc,
      sellingPrice: p.sellingPrice,
      costOrWholesale: p.dropshipPrice,
      minSellPrice: p.minSellPrice,
      maxSellPrice: p.maxSellPrice,
      stock: p.stockQuantity,
      isActive: p.isActive,
      isFeatured: p.isFeatured,
    }));
    const ext: UnifiedRow[] = externalProducts.map((p) => ({
      id: p.id,
      source: "external",
      title: p.title,
      slug: p.slug,
      imageSrc: p.image_urls[0] ? mediaUrl(p.image_urls[0]) : "",
      sellingPrice: p.price,
      costOrWholesale: p.cost_price,
      minSellPrice: null,
      maxSellPrice: null,
      stock: p.stock,
      isActive: p.is_active,
      isFeatured: p.is_featured,
      hiddenOverPlanLimit: Boolean(p.hidden_over_plan_limit),
    }));
    const all = [...imp, ...ext];
    const q = search.trim().toLowerCase();
    return all.filter((r) => {
      if (sourceFilter !== "all" && r.source !== sourceFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !r.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [externalProducts, search, sourceFilter, storeProducts]);

  const allowLandingFunnel = Boolean(subscription?.plan.allow_landing_funnel);

  function productPublicPath(slug: string): string {
    return allowLandingFunnel
      ? `/s/${storeSlug}/lp/${slug}`
      : `/s/${storeSlug}/products/${slug}`;
  }

  function copyFunnelLink(row: UnifiedRow) {
    if (!storeSlug) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://mart.implesia.com";
    const url = `${origin}${productPublicPath(row.slug)}`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(row.id);
    setTimeout(() => setCopiedId((prev) => (prev === row.id ? null : prev)), 2000);
  }

  async function handleToggleActive(row: UnifiedRow) {
    setBusyId(row.id);
    setError("");
    setNotice("");
    const nextActive = !row.isActive;
    try {
      if (row.source === "external") {
        const updated = await updateExternalProduct(row.id, { is_active: nextActive });
        setExternalProducts((prev) =>
          prev.map((item) => (item.id === row.id ? updated : item)),
        );
      } else {
        const updated = await updateStoreProduct(row.id, { isActive: nextActive });
        setStoreProducts((prev) =>
          prev.map((item) => (item.id === row.id ? updated : item)),
        );
      }
      setNotice(
        nextActive
          ? tx("Product published to your store.")
          : tx("Product unpublished (set to draft)."),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Failed to update product status."));
    } finally {
      setBusyId(null);
    }
  }

  function startEditingPrice(row: UnifiedRow) {
    setEditingPriceId(row.id);
    setEditingPriceValue(String(row.sellingPrice));
    setPriceError("");
    setError("");
  }

  function cancelEditingPrice() {
    setEditingPriceId(null);
    setEditingPriceValue("");
    setPriceError("");
  }

  async function handleSavePrice(row: UnifiedRow) {
    const check = validateStoreProductSellingPrice({
      source: row.source,
      rawValue: editingPriceValue,
      wholesalePrice: row.costOrWholesale,
      minSellPrice: row.minSellPrice,
      maxSellPrice: row.maxSellPrice,
      locale,
    });
    if (!check.valid) {
      setPriceError(check.error);
      return;
    }
    setBusyId(row.id);
    setPriceError("");
    setError("");
    setNotice("");
    try {
      if (row.source === "external") {
        const updated = await updateExternalProduct(row.id, { price: check.normalizedPrice });
        setExternalProducts((prev) =>
          prev.map((item) => (item.id === row.id ? updated : item)),
        );
      } else {
        const updated = await updateStoreProduct(row.id, {
          sellingPrice: check.normalizedPrice,
        });
        setStoreProducts((prev) =>
          prev.map((item) => (item.id === row.id ? updated : item)),
        );
      }
      setEditingPriceId(null);
      setEditingPriceValue("");
      setNotice(tx("Selling price updated."));
    } catch (err) {
      setPriceError(err instanceof Error ? err.message : tx("Failed to update selling price."));
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublishStore() {
    setPublishingStore(true);
    setError("");
    setNotice("");
    try {
      const updated = await publishMyStore();
      setStoreState(updated.slug, updated.isPublished, updated.publishedAt);
      setNotice(tx("Your store is now live! Public product links are active."));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Failed to publish store."));
    } finally {
      setPublishingStore(false);
    }
  }

  async function handleRemove(row: UnifiedRow) {
    setBusyId(row.id);
    setError("");
    setNotice("");
    try {
      if (row.source === "external") {
        await deleteExternalProduct(row.id);
      } else {
        await removeStoreProduct(row.id);
      }
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove product.");
    } finally {
      setBusyId(null);
    }
  }

  const maxExt = subscription?.plan.max_external_products ?? null;
  const usedExt = externalProducts.length;
  const activeCount = rows.filter((r) => r.isActive).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("My Store Products")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Manage imported Implesia wholesale items and your own external products in one unified table.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dropshipper/catalog"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="inventory_2" className="text-[16px]" />
            {tx("Import from Implesia")}
          </Link>
          <Link
            href="/dropshipper/products/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
          >
            <MaterialIcon name="add_box" className="text-[16px]" />
            {tx("Add External Product")}
            {maxExt !== null ? ` (${usedExt}/${maxExt})` : ""}
          </Link>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {storeSlug ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs",
            storePublished
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
              : "border-amber-200 bg-amber-50/80 text-amber-950",
          )}
        >
          <div className="min-w-0">
            <p className="font-bold">
              {storePublished
                ? tx("Your storefront is live")
                : tx("Your storefront is currently in Draft")}
            </p>
            <p className="mt-0.5 text-[11px] opacity-85">
              {storePublished
                ? tx("Published products below are visible on your public storefront and product links.")
                : tx("Public product links stay hidden until you publish your store. You can preview your store anytime.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/preview/store/${encodeURIComponent(storeSlug)}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <MaterialIcon name="visibility" className="text-[15px]" />
              {tx("Preview Store")}
            </Link>
            {storePublished ? (
              <Link
                href={`/s/${encodeURIComponent(storeSlug)}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <MaterialIcon name="open_in_new" className="text-[15px]" />
                {tx("View Live Store")}
              </Link>
            ) : (
              <button
                type="button"
                disabled={publishingStore || activeCount === 0}
                onClick={() => void handlePublishStore()}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0b5e56] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-40"
              >
                <MaterialIcon name="rocket_launch" className="text-[15px]" />
                {publishingStore ? tx("Publishing...") : tx("Publish Store")}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `${tx("All")} (${storeProducts.length + externalProducts.length})`],
              ["implesia", `${tx("Implesia")} (${storeProducts.length})`],
              ["external", `${tx("External")} (${externalProducts.length})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setSourceFilter(val);
                setExtPage(1);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                sourceFilter === val
                  ? "bg-[#0b5e56] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setExtPage(1);
          }}
          placeholder={tx("Search product title or slug...")}
          className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none sm:w-64"
        />
      </div>

      {/* Unified Product Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="w-10 px-3 py-2.5">#</th>
                <th className="w-8 px-2 py-2.5">
                  <span className="sr-only">{tx("Select")}</span>
                </th>
                <th className="px-3 py-2.5">{tx("Product")}</th>
                <th className="px-3 py-2.5">{tx("Source")}</th>
                <th className="px-3 py-2.5">{tx("Status")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Wholesale Price")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Selling Price")}</th>
                <th className="px-3 py-2.5 text-right">{locale === "bn" ? "নিট লাভ" : "Net Profit"}</th>
                <th className="px-3 py-2.5 text-right">{tx("Stock")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-xs text-slate-400">
                    {tx("Loading store products...")}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-xs text-slate-500">
                    {tx("No products in your store yet. Import from")}{" "}
                    <Link
                      href="/dropshipper/catalog"
                      className="font-semibold text-[#0b5e56] underline"
                    >
                      {tx("Implesia Catalog")}
                    </Link>{" "}
                    {tx("or")}{" "}
                    <Link
                      href="/dropshipper/products/new"
                      className="font-semibold text-[#0b5e56] underline"
                    >
                      {tx("add an external product")}
                    </Link>
                    .
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const isEditingThis = editingPriceId === row.id;
                  const floorPrice =
                    row.source === "implesia"
                      ? Math.max(row.costOrWholesale ?? 0, row.minSellPrice ?? 0, 1)
                      : 1;
                  return (
                    <tr key={`${row.source}-${row.id}`} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-400">{idx + 1}</td>
                      <td className="px-2 py-2.5">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedIds[row.id])}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({ ...prev, [row.id]: e.target.checked }))
                          }
                          className="h-3.5 w-3.5 accent-[#0b5e56]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {row.imageSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.imageSrc}
                              alt={row.title}
                              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                              <MaterialIcon name="image" className="text-[18px]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate max-w-[240px] text-xs font-bold text-slate-900">
                              {row.title}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {storeSlug ? productPublicPath(row.slug) : tx("Store not set up yet")}
                              {storeSlug && (!storePublished || !row.isActive)
                                ? ` (${tx("Draft")})`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                              row.source === "external"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-[#d6f7f5] text-[#0b5e56]",
                            )}
                          >
                            {row.source === "external" ? tx("External") : tx("Implesia")}
                          </span>
                          {row.hiddenOverPlanLimit ? (
                            <Link
                              href="/dropshipper/billing"
                              className="inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100"
                              title={tx("Upgrade your plan to make this product visible on your storefront again")}
                            >
                              {tx("Hidden: over plan limit")}
                            </Link>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                            !row.isActive
                              ? "bg-slate-100 text-slate-600"
                              : storePublished
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800",
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              !row.isActive
                                ? "bg-slate-400"
                                : storePublished
                                  ? "bg-emerald-500"
                                  : "bg-amber-500",
                            )}
                          />
                          {!row.isActive
                            ? tx("Draft")
                            : storePublished
                              ? tx("Published")
                              : tx("Ready (Store Draft)")}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums text-slate-600">
                        {row.costOrWholesale !== null ? formatTaka(row.costOrWholesale) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {isEditingThis ? (
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                min={floorPrice}
                                max={row.maxSellPrice ?? undefined}
                                step={1}
                                value={editingPriceValue}
                                onChange={(e) => {
                                  setEditingPriceValue(e.target.value);
                                  setPriceError("");
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void handleSavePrice(row);
                                  } else if (e.key === "Escape") {
                                    cancelEditingPrice();
                                  }
                                }}
                                aria-label={tx("Selling Price")}
                                className="w-24 rounded-lg border border-[#0b5e56] bg-white px-2 py-1 text-right text-xs font-bold tabular-nums focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => void handleSavePrice(row)}
                                className="rounded-lg bg-[#0b5e56] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#094c45] disabled:opacity-40"
                              >
                                {tx("Save")}
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditingPrice}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                {tx("Cancel")}
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-400">
                              {tx("Min:")} {formatTaka(floorPrice)}
                              {row.maxSellPrice ? ` · ${tx("Max:")} ${formatTaka(row.maxSellPrice)}` : ""}
                            </p>
                            {priceError ? (
                              <p className="max-w-[220px] text-right text-[10px] font-semibold text-rose-600">
                                {priceError}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end">
                            <button
                              type="button"
                              onClick={() => startEditingPrice(row)}
                              className="group inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-xs font-bold tabular-nums text-slate-900 hover:bg-slate-100"
                              title={tx("Edit selling price")}
                            >
                              <span>{formatTaka(row.sellingPrice)}</span>
                              <MaterialIcon
                                name="edit"
                                className="text-[13px] text-slate-400 group-hover:text-[#0b5e56]"
                              />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs font-bold tabular-nums">
                        {row.costOrWholesale !== null ? (
                          <span
                            className={
                              row.sellingPrice - row.costOrWholesale < 0
                                ? "text-rose-600"
                                : "text-emerald-700"
                            }
                          >
                            {formatTaka(row.sellingPrice - row.costOrWholesale)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums text-slate-700">
                        {row.stock === null ? tx("In Stock") : row.stock}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {row.source === "implesia" && row.catalogProductId ? (
                            <Link
                              href={`/dropshipper/catalog/${encodeURIComponent(row.catalogProductId)}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <MaterialIcon name="visibility" className="text-[13px]" />
                              {locale === "bn" ? "বিস্তারিত" : "Details"}
                            </Link>
                          ) : storeSlug ? (
                            <Link
                              href={
                                storePublished && row.isActive
                                  ? productPublicPath(row.slug)
                                  : `/preview/store/${encodeURIComponent(storeSlug)}/products/${encodeURIComponent(row.slug)}`
                              }
                              target="_blank"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <MaterialIcon name="visibility" className="text-[13px]" />
                              {locale === "bn" ? "বিস্তারিত" : "Details"}
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => void handleToggleActive(row)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-40",
                              row.isActive
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
                            )}
                          >
                            <MaterialIcon
                              name={row.isActive ? "visibility_off" : "publish"}
                              className="text-[13px]"
                            />
                            {row.isActive ? tx("Unpublish") : tx("Publish")}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyFunnelLink(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2bc0b5]/50 bg-[#d6f7f5]/50 px-2.5 py-1 text-xs font-semibold text-[#0b5e56] hover:bg-[#d6f7f5]"
                          >
                            <MaterialIcon
                              name={copiedId === row.id ? "check" : "link"}
                              className="text-[13px]"
                            />
                            {copiedId === row.id ? tx("Copied!") : tx("Copy Funnel Link")}
                          </button>
                          {row.source === "external" ? (
                            <Link
                              href={`/dropshipper/products/new?edit=${encodeURIComponent(row.id)}`}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {tx("Edit")}
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => void handleRemove(row)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                          >
                            {tx("Remove")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {(() => {
          const pag = getExternalProductPaginationMeta(extTotal, extPage, EXTERNAL_PAGE_LIMIT);
          if (!pag.showControls) return null;
          return (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                {tx("External products page")} {pag.page} / {pag.totalPages} ({pag.total}{" "}
                {tx("total")})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!pag.hasPrev || loading}
                  onClick={() => setExtPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {tx("Previous")}
                </button>
                <button
                  type="button"
                  disabled={!pag.hasNext || loading}
                  onClick={() => setExtPage((p) => Math.min(pag.totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {tx("Next")}
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
