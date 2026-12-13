"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { createDebouncedSearchRunner } from "@/lib/debounced-search";
import {
  deleteExternalProduct,
  getExternalProductPaginationMeta,
  listExternalProductsPage,
  type ExternalProduct,
} from "@/lib/mart-api/dropshipper-hybrid";
import {
  listStoreProducts,
  removeStoreProduct,
  type DropshipperStoreProduct,
} from "@/lib/mart-api/dropshipper-store";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

type UnifiedRow = {
  id: string;
  source: "implesia" | "external";
  title: string;
  slug: string;
  imageSrc: string;
  sellingPrice: number;
  costOrWholesale: number | null;
  stock: number | null;
  isActive: boolean;
  isFeatured: boolean;
  hiddenOverPlanLimit?: boolean;
};

export default function DropshipperProductsPage() {
  const { tx } = useI18n();
  const { storeSlug, storePublished, subscription } = useDropshipperPortal();
  const [storeProducts, setStoreProducts] = useState<DropshipperStoreProduct[]>([]);
  const [externalProducts, setExternalProducts] = useState<ExternalProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const EXTERNAL_PAGE_LIMIT = 100;
  const [sourceFilter, setSourceFilter] = useState<"all" | "implesia" | "external">("all");
  const [search, setSearch] = useState("");
  const [extPage, setExtPage] = useState(1);
  const [extTotal, setExtTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      source: "implesia",
      title: p.customTitle || p.title,
      slug: p.productSlug,
      imageSrc: p.imageSrc,
      sellingPrice: p.sellingPrice,
      costOrWholesale: p.dropshipPrice,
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

  async function handleRemove(row: UnifiedRow) {
    setBusyId(row.id);
    setError("");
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

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `All (${storeProducts.length + externalProducts.length})`],
              ["implesia", `Implesia (${storeProducts.length})`],
              ["external", `External (${externalProducts.length})`],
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
                <th className="px-3 py-2.5 text-right">{tx("Selling Price")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Stock")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-400">
                    {tx("Loading store products...")}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-500">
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
                rows.map((row, idx) => (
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
                          <p className="truncate max-w-[260px] text-xs font-bold text-slate-900">
                            {row.title}
                          </p>
                          <p className="font-mono text-[10px] text-slate-400">
                            {storeSlug ? productPublicPath(row.slug) : tx("Store not set up yet")}
                            {storeSlug && !storePublished ? ` (${tx("Draft")})` : ""}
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
                    <td className="px-3 py-2.5 text-right">
                      <p className="text-xs font-bold tabular-nums text-slate-900">
                        {formatTaka(row.sellingPrice)}
                      </p>
                      {row.costOrWholesale !== null ? (
                        <p className="text-[10px] text-slate-400">
                          {tx("Cost:")} {formatTaka(row.costOrWholesale)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums text-slate-700">
                      {row.stock === null ? tx("In Stock") : row.stock}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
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
                ))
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
