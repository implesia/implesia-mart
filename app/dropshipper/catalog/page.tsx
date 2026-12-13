"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  getDropshipperCatalog,
  type DropshipperCatalogProduct,
} from "@/lib/mart-api/dropshipper";
import { bulkAddCatalogProducts } from "@/lib/mart-api/dropshipper-portal-ux";
import { formatTaka } from "@/lib/mart-mock/store";

import { CatalogShareKitModal } from "../_components/catalog-share-kit-modal";
import { getCatalogDisplayPricing } from "@/lib/dropshipper/ux-helpers";
import { buildStoreBaseUrl } from "@/lib/mart-api/dropshipper-marketing";
import { useDropshipperPortal } from "../_components/dropshipper-shell";

export default function DropshipperCatalogPage() {
  const { tx } = useI18n();
  const { profile, storeSlug } = useDropshipperPortal();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<DropshipperCatalogProduct[]>([]);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Phase 4B: Bulk add + single Add to Store + Share Kit modal
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [shareProduct, setShareProduct] = useState<DropshipperCatalogProduct | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await getDropshipperCatalog({ q: q || undefined, page, pageSize: 24 });
        if (!active) return;
        setItems(res.items);
        setPages(res.pages);
        setTotal(res.total);
        setSelectedIds([]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load catalog.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [page, q]);

  const storeBaseUrl = buildStoreBaseUrl(storeSlug || profile.shopSlug);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleSelectAll() {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((p) => p.id));
    }
  }

  async function handleAddSingle(productId: string) {
    setAddingId(productId);
    setError("");
    try {
      const res = await bulkAddCatalogProducts([productId]);
      setAddedIds((prev) => ({ ...prev, [productId]: true }));
      setToast(
        res.added > 0
          ? tx("Added to your store!")
          : tx("Already in your store."),
      );
      setTimeout(() => setToast(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add product to store.");
    } finally {
      setAddingId(null);
    }
  }

  async function handleBulkAdd() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setError("");
    try {
      const res = await bulkAddCatalogProducts(selectedIds);
      const nextAdded: Record<string, boolean> = { ...addedIds };
      for (const id of selectedIds) nextAdded[id] = true;
      setAddedIds(nextAdded);
      setSelectedIds([]);
      setToast(
        `${tx("Added to your store:")} ${res.added} · ${tx("Already in store:")} ${res.skipped}`,
      );
      setTimeout(() => setToast(""), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk add failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  function copyMarketingCopy(product: DropshipperCatalogProduct) {
    const lines = [
      product.title,
      product.subtitle ? product.subtitle : "",
      `Price: ৳${product.suggestedRetailPrice}`,
      product.weightGrams ? `Weight: ${product.weightGrams}g` : "",
    ].filter(Boolean);
    void navigator.clipboard.writeText(lines.join("\n"));
    setCopiedId(product.id);
    setTimeout(() => setCopiedId((prev) => (prev === product.id ? null : prev)), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {tx("Wholesale Product Catalog")}
          </h1>
          <p className="text-xs text-slate-500">
            {total}{" "}
            {tx("dropship-ready products · Add to your store, share on Facebook/WhatsApp, or place a COD order.")}
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQ(search.trim());
            setPage(1);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx("Search products...")}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:w-56"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {tx("Search")}
          </button>
        </form>
      </div>

      {/* Bulk Action Bar */}
      {items.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={items.length > 0 && selectedIds.length === items.length}
              onChange={toggleSelectAll}
              className="h-4 w-4 rounded accent-[#0b5e56]"
            />
            {tx("Select all on page")} ({selectedIds.length}/{items.length})
          </label>
          <div className="flex items-center gap-2">
            <Link
              href="/dropshipper/products"
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {tx("My Store Products")}
            </Link>
            <button
              type="button"
              disabled={selectedIds.length === 0 || bulkBusy}
              onClick={() => void handleBulkAdd()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-40"
            >
              <MaterialIcon name="add_shopping_cart" className="text-[15px]" />
              {bulkBusy
                ? tx("Adding...")
                : `${tx("Add Selected to Store")} (${selectedIds.length})`}
            </button>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {tx("No dropship products match your search.")}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => {
            const pricing = getCatalogDisplayPricing(product);
            const isSelected = selectedIds.includes(product.id);
            const isAdded = Boolean(addedIds[product.id]);
            return (
              <div
                key={product.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition hover:shadow-sm ${
                  isSelected ? "border-[#0b5e56] ring-1 ring-[#0b5e56]/25" : "border-slate-200 hover:border-indigo-300"
                }`}
              >
                <div className="relative aspect-[4/3] w-full bg-slate-100">
                  {product.imageSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.imageSrc}
                      alt={product.title}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                  <label className="absolute top-2.5 left-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-xs">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(product.id)}
                      className="h-3.5 w-3.5 rounded accent-[#0b5e56]"
                    />
                    {product.categoryName || tx("Catalog")}
                  </label>
                  <span className="absolute top-2.5 right-2.5 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    {product.stockQuantity == null ? tx("In Stock") : `${product.stockQuantity} left`}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h2 className="line-clamp-2 text-sm font-bold text-slate-900">
                    {product.title}
                  </h2>
                  {product.subtitle ? (
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                      {product.subtitle}
                    </p>
                  ) : null}

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] font-medium text-slate-500 uppercase">
                        {tx("Wholesale Price")}
                      </p>
                      <p className="text-base font-extrabold text-indigo-700 tabular-nums">
                        {formatTaka(product.dropshipPrice)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-medium text-slate-500 uppercase">
                        {tx("Default Selling")}
                      </p>
                      <p className="text-sm font-bold text-slate-800 tabular-nums">
                        {formatTaka(pricing.sellingPrice)}
                      </p>
                      <p className="text-[10px] font-semibold text-emerald-700">
                        ~{formatTaka(pricing.estimatedProfit)} {tx("profit")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    {product.weightGrams ? <span>{tx("Weight:")} {product.weightGrams}g</span> : null}
                    {product.minSellPrice != null ? (
                      <span>{tx("Min:")} {formatTaka(product.minSellPrice)}</span>
                    ) : null}
                    {product.maxSellPrice != null ? (
                      <span>{tx("Max:")} {formatTaka(product.maxSellPrice)}</span>
                    ) : null}
                  </div>

                  {/* Primary Action Row: Add to My Store + Share Kit */}
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-3.5">
                    <button
                      type="button"
                      disabled={addingId === product.id}
                      onClick={() => void handleAddSingle(product.id)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                        isAdded
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "bg-[#0b5e56] text-white hover:bg-[#094c45]"
                      }`}
                    >
                      <MaterialIcon
                        name={isAdded ? "check_circle" : "add_business"}
                        className="text-[15px]"
                      />
                      {addingId === product.id
                        ? tx("Adding...")
                        : isAdded
                          ? tx("In My Store")
                          : tx("Add to my store")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareProduct(product)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50/70 px-2.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100/70"
                    >
                      <MaterialIcon name="share" className="text-[15px]" />
                      {tx("Share Kit")}
                    </button>
                  </div>

                  {/* Secondary Row: Copy Copy, Download Image, Direct Order */}
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyMarketingCopy(product)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      title={tx("Copy marketing text")}
                    >
                      <MaterialIcon
                        name={copiedId === product.id ? "check" : "content_copy"}
                        className="text-[14px]"
                      />
                      {copiedId === product.id ? tx("Copied") : tx("Copy Copy")}
                    </button>
                    {product.imageSrc ? (
                      <a
                        href={product.imageSrc}
                        download={`${product.slug}.jpg`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        title={tx("Download product image")}
                      >
                        <MaterialIcon name="download" className="text-[16px]" />
                      </a>
                    ) : null}
                    <Link
                      href={`/dropshipper/orders/new?product=${encodeURIComponent(product.id)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      {tx("Order Now")}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            {tx("Previous")}
          </button>
          <span className="text-xs font-medium text-slate-600">
            {tx("Page")} {page} {tx("of")} {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            {tx("Next")}
          </button>
        </div>
      ) : null}

      {shareProduct ? (
        <CatalogShareKitModal
          productId={shareProduct.id}
          title={shareProduct.title}
          imageSrc={shareProduct.imageSrc ?? ""}
          suggestedPrice={shareProduct.suggestedRetailPrice}
          storeUrl={`${storeBaseUrl}/products/${shareProduct.slug}`}
          shopName={profile.shopName}
          onClose={() => setShareProduct(null)}
        />
      ) : null}
    </div>
  );
}
