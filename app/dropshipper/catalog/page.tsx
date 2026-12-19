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

import { AddToStoreModal } from "../_components/add-to-store-modal";
import { CatalogShareKitModal } from "../_components/catalog-share-kit-modal";
import { getCatalogDisplayPricing } from "@/lib/dropshipper/ux-helpers";
import { buildStoreBaseUrl } from "@/lib/mart-api/dropshipper-marketing";
import { useDropshipperPortal } from "../_components/dropshipper-shell";

export default function DropshipperCatalogPage() {
  const { locale, tx } = useI18n();
  const isBn = locale === "bn";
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

  // Phase 4: Bulk add + Add-to-Store selling-price modal + Share Kit modal
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [modalProduct, setModalProduct] = useState<DropshipperCatalogProduct | null>(null);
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((product) => {
            const pricing = getCatalogDisplayPricing(product);
            const isSelected = selectedIds.includes(product.id);
            const isAdded = Boolean(addedIds[product.id]);
            const detailHref = `/dropshipper/catalog/${encodeURIComponent(product.id)}`;
            return (
              <div
                key={product.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-2xs transition hover:shadow-md ${
                  isSelected
                    ? "border-[#0b5e56] ring-1 ring-[#0b5e56]/25"
                    : "border-slate-200 hover:border-[#0b5e56]/50"
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <Link href={detailHref} className="block h-full w-full">
                    {product.imageSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageSrc}
                        alt={product.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-300">
                        <MaterialIcon name="inventory_2" className="text-[36px]" />
                      </div>
                    )}
                  </Link>
                  <label className="absolute top-2 left-2 inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-700 shadow-xs">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(product.id)}
                      className="h-3 w-3 rounded accent-[#0b5e56]"
                    />
                    <span className="max-w-[90px] truncate">
                      {product.categoryName || tx("Catalog")}
                    </span>
                  </label>
                  <span className="absolute top-2 right-2 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    {product.stockQuantity == null
                      ? tx("In Stock")
                      : `${product.stockQuantity} ${isBn ? "বাকি" : "left"}`}
                  </span>
                  {product.isVerified ? (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-0.5 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      <MaterialIcon name="verified" className="text-[12px] text-emerald-400" />
                      {isBn ? "ভেরিফায়েড" : "Verified"}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <Link href={detailHref} className="block">
                    <h2 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 group-hover:text-[#0b5e56]">
                      {product.title}
                    </h2>
                  </Link>

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-50 p-2 text-[11px]">
                    <div>
                      <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                        {tx("Wholesale Price")}
                      </p>
                      <p className="text-sm font-extrabold text-indigo-700 tabular-nums">
                        {formatTaka(product.dropshipPrice)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                        {isBn ? "প্রস্তাবিত বিক্রয়" : "Suggested"}
                      </p>
                      <p className="text-sm font-bold text-slate-800 tabular-nums">
                        {formatTaka(pricing.sellingPrice)}
                      </p>
                    </div>
                    <div className="col-span-2 flex items-center justify-between border-t border-slate-200/70 pt-1.5 text-[10px]">
                      <span className="font-medium text-slate-500">
                        {isBn ? "আনুমানিক লাভ" : "Est. Profit"}
                      </span>
                      <span className="font-extrabold text-emerald-700 tabular-nums">
                        +{formatTaka(pricing.estimatedProfit)}
                      </span>
                    </div>
                  </div>

                  {/* Primary CTA: Add to My Store (opens selling-price modal) */}
                  <div className="mt-auto space-y-1.5 pt-3">
                    <button
                      type="button"
                      onClick={() => setModalProduct(product)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                        isAdded
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "bg-[#0b5e56] text-white hover:bg-[#094c45]"
                      }`}
                    >
                      <MaterialIcon
                        name={isAdded ? "check_circle" : "add_business"}
                        className="text-[15px]"
                      />
                      {isAdded ? tx("In My Store") : tx("Add to My Store")}
                    </button>

                    {/* Secondary Row: View Details + Compact Icon Actions */}
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={detailHref}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      >
                        <MaterialIcon name="visibility" className="text-[14px]" />
                        {isBn ? "বিস্তারিত" : "View Details"}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setShareProduct(product)}
                        className="inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50/70 p-1.5 text-indigo-700 hover:bg-indigo-100/70"
                        title={tx("Share Kit")}
                        aria-label={tx("Share Kit")}
                      >
                        <MaterialIcon name="share" className="text-[15px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyMarketingCopy(product)}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        title={copiedId === product.id ? tx("Copied") : tx("Copy marketing text")}
                        aria-label={copiedId === product.id ? tx("Copied") : tx("Copy marketing text")}
                      >
                        <MaterialIcon
                          name={copiedId === product.id ? "check" : "content_copy"}
                          className="text-[15px]"
                        />
                      </button>
                      <Link
                        href={`/dropshipper/orders/new?product=${encodeURIComponent(product.id)}`}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        title={tx("Order Now")}
                        aria-label={tx("Order Now")}
                      >
                        <MaterialIcon name="shopping_bag" className="text-[15px]" />
                      </Link>
                    </div>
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

      {modalProduct ? (
        <AddToStoreModal
          product={modalProduct}
          onClose={() => setModalProduct(null)}
          onAdded={(productId, savedPrice) => {
            setAddedIds((prev) => ({ ...prev, [productId]: true }));
            setToast(
              isBn
                ? `পণ্যটি ${formatTaka(savedPrice)} মূল্যে আপনার স্টোরে যোগ হয়েছে!`
                : `Added to your store at ${formatTaka(savedPrice)}!`,
            );
            setTimeout(() => setToast(""), 3500);
          }}
        />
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
