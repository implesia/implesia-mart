"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getDropshipperCatalog,
  type DropshipperCatalogProduct,
} from "@/lib/mart-api/dropshipper";
import { formatTaka } from "@/lib/mart-mock/store";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperCatalogPage() {
  const { tx } = useI18n();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<DropshipperCatalogProduct[]>([]);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState("");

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
            {total} {tx("dropship-ready products · Copy marketing kit or place a white-label COD order.")}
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
            className="w-56 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {tx("Search")}
          </button>
        </form>
      </div>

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
            const suggestedProfit = Math.max(
              0,
              product.suggestedRetailPrice - product.dropshipPrice,
            );
            return (
              <div
                key={product.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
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
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-xs">
                    {product.categoryName || tx("Catalog")}
                  </span>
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
                        {tx("Suggested Retail")}
                      </p>
                      <p className="text-sm font-bold text-slate-800 tabular-nums">
                        {formatTaka(product.suggestedRetailPrice)}
                      </p>
                      <p className="text-[10px] font-semibold text-emerald-700">
                        ~{formatTaka(suggestedProfit)} {tx("profit")}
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

                  <div className="mt-auto flex items-center gap-2 pt-3.5">
                    <button
                      type="button"
                      onClick={() => copyMarketingCopy(product)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      title={tx("Copy marketing text")}
                    >
                      <MaterialIcon
                        name={copiedId === product.id ? "check" : "content_copy"}
                        className="text-[15px]"
                      />
                      {copiedId === product.id ? tx("Copied") : tx("Copy Copy")}
                    </button>
                    {product.imageSrc ? (
                      <a
                        href={product.imageSrc}
                        download={`${product.slug}.jpg`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                        title={tx("Download product image")}
                      >
                        <MaterialIcon name="download" className="text-[16px]" />
                      </a>
                    ) : null}
                    <Link
                      href={`/dropshipper/orders/new?product=${encodeURIComponent(product.id)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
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
    </div>
  );
}
