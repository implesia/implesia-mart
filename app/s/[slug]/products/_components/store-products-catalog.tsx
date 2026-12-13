"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { useI18n } from "@/lib/i18n/provider";
import type { PublicStoreProduct, PublicStorefront } from "@/lib/mart-api/public-stores";
import { StoreProductCard } from "../../_components/section-renderer";
import { extractCategories } from "../../_components/templates/shared";

type SortKey = "featured" | "price_asc" | "price_desc";

export function StoreProductsCatalogView({
  store,
  products,
}: {
  store: PublicStorefront;
  products: PublicStoreProduct[];
}) {
  const { tx } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const categories = useMemo(() => extractCategories(products), [products]);
  const tokens = store.published_version?.style_tokens;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (category !== "all" && p.category_slug !== category) return false;
      if (verifiedOnly && !p.is_verified) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.category_name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sort === "price_asc") {
      list = [...list].sort((a, b) => a.selling_price - b.selling_price);
    } else if (sort === "price_desc") {
      list = [...list].sort((a, b) => b.selling_price - a.selling_price);
    }
    return list;
  }, [products, query, category, sort, verifiedOnly]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-950">
            {tx("All Products")} ({filtered.length})
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Search by category, price, or product name.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tx("Search products...")}
              className="h-10 w-52 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-slate-900"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="all">{tx("All Categories")}</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="featured">{tx("Popular")}</option>
            <option value="price_asc">{tx("Price: Low to High")}</option>
            <option value="price_desc">{tx("Price: High to Low")}</option>
          </select>
          <label className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
            />
            {tx("Verified Products")}
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          {tx("No products found. Try another filter or search term.")}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {filtered.map((product) => (
            <StoreProductCard
              key={product.id}
              product={product}
              storeSlug={store.slug}
              tokens={tokens}
            />
          ))}
        </div>
      )}
    </div>
  );
}
