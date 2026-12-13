"use client";

import { useState } from "react";
import { StoreLink as Link, useStoreHref } from "@/lib/dropshipper-storefront/preview-context";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ShoppingBag, Star } from "lucide-react";

import { resolveStoreNavHref } from "@/lib/dropshipper-storefront/funnel";
import { useI18n } from "@/lib/i18n/provider";
import { mediaUrl } from "@/lib/mart-api/media-url";
import type { PublicStoreProduct } from "@/lib/mart-api/public-stores";

import { useStoreCart } from "../store-cart-context";
import { StoreProductImage } from "../store-product-image";
import { trackStoreAddToCart } from "../store-tracking";
import {
  discountPercent,
  orderedEnabledSections,
  STORE_TRUST_BADGES,
  uniqueCategories,
  type StoreTemplateProps,
} from "./shared";

export function MinimalBoutiqueTemplate({ store, products, reviews = [] }: StoreTemplateProps) {
  const { tx } = useI18n();
  const router = useRouter();
  const storeHref = useStoreHref();
  const { addItem } = useStoreCart();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const sections = orderedEnabledSections(store.sections_config);
  const categories = uniqueCategories(products);
  const featured = products.filter((p) => p.is_featured);
  const filteredProducts =
    selectedCategory === "all"
      ? products
      : products.filter((p) => p.category_slug === selectedCategory);

  const heroBanner = store.hero_config.banner_image_url
    ? mediaUrl(store.hero_config.banner_image_url)
    : "";

  function handleAddToBag(product: PublicStoreProduct) {
    if (!product.in_stock) return;
    if (product.has_variants && product.variants.length > 0) {
      router.push(storeHref(`/s/${store.slug}/products/${product.slug}`));
      return;
    }
    addItem({
      productId: product.product_id,
      sourceType: product.source_type ?? "implesia",
      variantId: null,
      slug: product.slug,
      title: product.title,
      variantLabel: null,
      imageSrc: product.image_src,
      unitPrice: product.selling_price,
      maxStock: product.stock_quantity,
    });
    trackStoreAddToCart({
      id: product.product_id,
      name: product.title,
      value: product.selling_price,
      quantity: 1,
    });
  }

  function renderEditorialCard(product: PublicStoreProduct) {
    const pct = discountPercent(product.selling_price, product.compare_at_price);
    return (
      <article key={product.id} className="group flex flex-col">
        <Link
          href={`/s/${store.slug}/products/${product.slug}`}
          className="relative aspect-[4/5] overflow-hidden rounded-xl border border-slate-200/70 bg-white"
        >
          <StoreProductImage
            src={product.image_src}
            media={product.media}
            alt={product.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-103"
          />
          {pct && (
            <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-900 shadow-xs">
              Save {pct}%
            </span>
          )}
          {!product.in_stock && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/75 text-xs font-semibold uppercase tracking-widest text-slate-900">
              Sold Out
            </span>
          )}
        </Link>

        <div className="mt-3 flex flex-1 flex-col">
          <Link
            href={`/s/${store.slug}/products/${product.slug}`}
            className="line-clamp-2 text-sm font-medium text-slate-900 hover:underline"
          >
            {product.title}
          </Link>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className="text-sm font-bold"
              style={{ color: "var(--ds-primary)" }}
            >
              ৳{product.selling_price.toLocaleString()}
            </span>
            {product.compare_at_price &&
              product.compare_at_price > product.selling_price && (
                <span className="text-xs text-slate-400 line-through">
                  ৳{product.compare_at_price.toLocaleString()}
                </span>
              )}
          </div>
          <button
            type="button"
            disabled={!product.in_stock}
            onClick={() => handleAddToBag(product)}
            className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {product.in_stock ? "Add to Bag" : "Unavailable"}
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-14">
      {sections.map((section) => {
        if (section.type === "hero") {
          return (
            <section
              key={section.id}
              className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10"
            >
              <div className="grid items-center gap-8 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-10 lg:grid-cols-2">
                <div>
                  <p
                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                    style={{ color: "var(--ds-primary)" }}
                  >
                    {store.brand_config.shop_name || store.slug}
                  </p>
                  <h1 className="mt-3 text-3xl font-light tracking-tight text-slate-950 sm:text-5xl">
                    {store.hero_config.title || "Curated Everyday Essentials"}
                  </h1>
                  {(store.hero_config.subtitle || store.brand_config.tagline) && (
                    <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                      {store.hero_config.subtitle || store.brand_config.tagline}
                    </p>
                  )}
                  <div className="mt-7 flex flex-wrap gap-3">
                    <a
                      href={resolveStoreNavHref(store.slug, store.hero_config.cta_href || "#all-products")}
                      className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-wider transition hover:opacity-90"
                      style={{
                        backgroundColor: "var(--ds-btn)",
                        color: "var(--ds-btn-text)",
                      }}
                    >
                      {store.hero_config.cta_text || "Explore Collection"}
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>
                <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100">
                  {heroBanner ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={heroBanner}
                      alt={store.hero_config.title || store.brand_config.shop_name}
                      className="h-full w-full object-cover"
                    />
                  ) : products[0]?.image_src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mediaUrl(products[0].image_src)}
                      alt={products[0].title}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "trust_badges") {
          return (
            <section
              key={section.id}
              className="mx-auto max-w-6xl border-y border-slate-200/80 px-4 py-8 sm:px-6"
            >
              <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
                {STORE_TRUST_BADGES.map((badge) => (
                  <div key={badge.title} className="text-center">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      {tx(badge.title)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{tx(badge.subtitle)}</p>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (section.type === "featured_products" && featured.length > 0) {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="mb-7 text-center">
                <h2 className="text-2xl font-light tracking-tight text-slate-950">
                  {section.title || "Editor’s Picks"}
                </h2>
                {section.subtitle && (
                  <p className="mt-1.5 text-sm text-slate-500">{section.subtitle}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
                {featured.map(renderEditorialCard)}
              </div>
            </section>
          );
        }

        if (section.type === "categories" && categories.length > 1) {
          return (
            <section
              key={section.id}
              className="mx-auto max-w-6xl px-4 text-center sm:px-6"
            >
              <div className="inline-flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="rounded-full border px-4 py-1.5 text-xs font-semibold transition"
                  style={
                    selectedCategory === "all"
                      ? {
                          borderColor: "var(--ds-primary)",
                          backgroundColor: "var(--ds-primary)",
                          color: "var(--ds-btn-text)",
                        }
                      : {
                          borderColor: "#CBD5E1",
                          backgroundColor: "#FFFFFF",
                          color: "#334155",
                        }
                  }
                >
                  All Pieces
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className="rounded-full border px-4 py-1.5 text-xs font-semibold transition"
                    style={
                      selectedCategory === cat.slug
                        ? {
                            borderColor: "var(--ds-primary)",
                            backgroundColor: "var(--ds-primary)",
                            color: "var(--ds-btn-text)",
                          }
                        : {
                            borderColor: "#CBD5E1",
                            backgroundColor: "#FFFFFF",
                            color: "#334155",
                          }
                    }
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </section>
          );
        }

        if (section.type === "all_products") {
          return (
            <section
              key={section.id}
              id="all-products"
              className="mx-auto max-w-6xl scroll-mt-24 px-4 sm:px-6"
            >
              <div className="mb-7 flex items-baseline justify-between border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-light tracking-tight text-slate-950">
                  {section.title || "The Collection"}
                </h2>
                <span className="text-xs uppercase tracking-widest text-slate-400">
                  {filteredProducts.length} items
                </span>
              </div>
              {filteredProducts.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No products in this collection yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
                  {filteredProducts.map(renderEditorialCard)}
                </div>
              )}
            </section>
          );
        }

        if (section.type === "promo_banner") {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="rounded-3xl border border-slate-200 bg-white px-6 py-10 text-center sm:px-12">
                <h3 className="text-2xl font-light text-slate-950">
                  {section.title || "Crafted for Everyday Elegance"}
                </h3>
                <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
                  {section.subtitle ||
                    "Shop with peace of mind — Cash on Delivery available across Bangladesh."}
                </p>
              </div>
            </section>
          );
        }

        if (section.type === "reviews") {
          if (!reviews || reviews.length === 0) return null;
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <h2 className="mb-6 text-center text-2xl font-light text-slate-950">
                {section.title || "ক্রেতাদের অভিজ্ঞতা"}
              </h2>
              <div className="grid gap-5 md:grid-cols-3">
                {reviews.slice(0, 6).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-6"
                  >
                    <div className="flex gap-0.5 text-amber-500">
                      {Array.from({ length: Math.max(1, Math.min(5, rev.rating)) }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-900">
                      {rev.reviewer_name} — {rev.product_title}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
}
