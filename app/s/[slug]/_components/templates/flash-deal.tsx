"use client";

import { useState } from "react";
import { StoreLink as Link, useStoreHref } from "@/lib/dropshipper-storefront/preview-context";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Flame,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react";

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

export function FlashDealTemplate({ store, products, reviews = [] }: StoreTemplateProps) {
  const { tx } = useI18n();
  const router = useRouter();
  const storeHref = useStoreHref();
  const { addItem, itemCount, subtotal } = useStoreCart();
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

  function handleInstantOrder(product: PublicStoreProduct) {
    if (!product.in_stock) return;
    if (product.has_variants && product.variants.length > 0) {
      router.push(storeHref(`/s/${store.slug}/products/${product.slug}`));
      return;
    }
    addItem(
      {
        productId: product.product_id,
        sourceType: product.source_type ?? "implesia",
        variantId: null,
        slug: product.slug,
        title: product.title,
        variantLabel: null,
        imageSrc: product.image_src,
        unitPrice: product.selling_price,
        maxStock: product.stock_quantity,
      },
      { openDrawer: false },
    );
    trackStoreAddToCart({
      id: product.product_id,
      name: product.title,
      value: product.selling_price,
      quantity: 1,
    });
    router.push(storeHref(`/s/${store.slug}/checkout`));
  }

  function renderDealCard(product: PublicStoreProduct) {
    const pct = discountPercent(product.selling_price, product.compare_at_price);
    const savings =
      product.compare_at_price && product.compare_at_price > product.selling_price
        ? product.compare_at_price - product.selling_price
        : 0;

    return (
      <article
        key={product.id}
        className="flex flex-col overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-xs transition hover:border-slate-300 hover:shadow-md"
      >
        <Link
          href={`/s/${store.slug}/products/${product.slug}`}
          className="relative aspect-square overflow-hidden bg-slate-100"
        >
          <StoreProductImage
            src={product.image_src}
            media={product.media}
            alt={product.title}
            className="h-full w-full object-cover"
          />
          {pct ? (
            <span
              className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase text-white shadow-sm"
              style={{ backgroundColor: "var(--ds-accent)" }}
            >
              <Flame className="h-3 w-3" />
              {pct}% OFF
            </span>
          ) : (
            <span
              className="absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white"
              style={{ backgroundColor: "var(--ds-primary)" }}
            >
              HOT DEAL
            </span>
          )}
          {!product.in_stock && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-black uppercase tracking-wider text-white">
              Out of Stock
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col p-3.5">
          <Link
            href={`/s/${store.slug}/products/${product.slug}`}
            className="line-clamp-2 text-sm font-extrabold text-slate-900 hover:underline"
          >
            {product.title}
          </Link>

          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span
              className="text-xl font-black"
              style={{ color: "var(--ds-primary)" }}
            >
              ৳{product.selling_price.toLocaleString()}
            </span>
            {product.compare_at_price &&
              product.compare_at_price > product.selling_price && (
                <span className="text-xs font-semibold text-slate-400 line-through">
                  ৳{product.compare_at_price.toLocaleString()}
                </span>
              )}
          </div>
          {savings > 0 && (
            <p className="mt-0.5 text-[11px] font-bold text-emerald-600">
              You save ৳{savings.toLocaleString()}
            </p>
          )}

          <button
            type="button"
            disabled={!product.in_stock}
            onClick={() => handleInstantOrder(product)}
            className="mt-auto flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-black uppercase tracking-wide shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
              marginTop: "0.75rem",
            }}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {product.in_stock ? "Order Now (COD)" : "Sold Out"}
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-8 pb-16 sm:pb-0">
      {sections.map((section) => {
        if (section.type === "hero") {
          return (
            <section
              key={section.id}
              className="relative overflow-hidden"
              style={{ backgroundColor: "var(--ds-primary)" }}
            >
              {heroBanner && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={heroBanner}
                  alt={store.hero_config.title || store.brand_config.shop_name}
                  className="absolute inset-0 h-full w-full object-cover opacity-25"
                />
              )}
              <div className="relative mx-auto max-w-6xl px-4 py-12 text-center text-white sm:px-6 sm:py-16">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black uppercase tracking-wider text-white shadow-sm"
                  style={{ backgroundColor: "var(--ds-accent)" }}
                >
                  <Flame className="h-3.5 w-3.5" />
                  Limited-Time Flash Deals
                </span>
                <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-black tracking-tight sm:text-5xl">
                  {store.hero_config.title ||
                    `Big Savings at ${store.brand_config.shop_name || store.slug}`}
                </h1>
                {(store.hero_config.subtitle || store.brand_config.tagline) && (
                  <p className="mx-auto mt-3 max-w-2xl text-sm text-white/90 sm:text-base">
                    {store.hero_config.subtitle || store.brand_config.tagline}
                  </p>
                )}
                <div className="mt-6 flex justify-center">
                  <a
                    href={resolveStoreNavHref(store.slug, store.hero_config.cta_href || "#all-products")}
                    className="inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-black uppercase tracking-wider shadow-xl transition hover:scale-103"
                    style={{
                      backgroundColor: "var(--ds-btn)",
                      color: "var(--ds-btn-text)",
                    }}
                  >
                    {store.hero_config.cta_text || "Claim Offer Now"}
                  </a>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "trust_badges") {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:grid-cols-4">
                {STORE_TRUST_BADGES.map((badge, idx) => (
                  <div key={badge.title} className="flex items-center gap-2.5">
                    {idx === 0 ? (
                      <ShieldCheck
                        className="h-5 w-5 shrink-0"
                        style={{ color: "var(--ds-accent)" }}
                      />
                    ) : idx === 1 ? (
                      <Truck
                        className="h-5 w-5 shrink-0"
                        style={{ color: "var(--ds-accent)" }}
                      />
                    ) : (
                      <CheckCircle2
                        className="h-5 w-5 shrink-0"
                        style={{ color: "var(--ds-accent)" }}
                      />
                    )}
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {tx(badge.title)}
                      </p>
                      <p className="text-[11px] text-slate-500">{tx(badge.subtitle)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (section.type === "featured_products" && featured.length > 0) {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="mb-4 flex items-center gap-2">
                <Flame className="h-5 w-5" style={{ color: "var(--ds-accent)" }} />
                <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                  {section.title || "Top Flash Offers"}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                {featured.map(renderDealCard)}
              </div>
            </section>
          );
        }

        if (section.type === "categories" && categories.length > 1) {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="rounded-xl px-4 py-2 text-xs font-black uppercase transition"
                  style={
                    selectedCategory === "all"
                      ? {
                          backgroundColor: "var(--ds-btn)",
                          color: "var(--ds-btn-text)",
                        }
                      : {
                          backgroundColor: "#FFFFFF",
                          color: "#1E293B",
                          border: "1px solid #CBD5E1",
                        }
                  }
                >
                  All Deals
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className="rounded-xl px-4 py-2 text-xs font-black uppercase transition"
                    style={
                      selectedCategory === cat.slug
                        ? {
                            backgroundColor: "var(--ds-btn)",
                            color: "var(--ds-btn-text)",
                          }
                        : {
                            backgroundColor: "#FFFFFF",
                            color: "#1E293B",
                            border: "1px solid #CBD5E1",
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
              <div className="mb-4 flex items-end justify-between">
                <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                  {section.title || "All Offer Products"}
                </h2>
                <span className="text-xs font-bold text-slate-500">
                  {filteredProducts.length} deals
                </span>
              </div>
              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  No deals available right now.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                  {filteredProducts.map(renderDealCard)}
                </div>
              )}
            </section>
          );
        }

        if (section.type === "promo_banner") {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div
                className="rounded-2xl p-6 text-center text-white shadow-md"
                style={{ backgroundColor: "var(--ds-accent)" }}
              >
                <h3 className="text-xl font-black uppercase">
                  {section.title || "100% Cash on Delivery — Zero Advance Needed"}
                </h3>
                <p className="mt-1 text-sm text-white/90">
                  {section.subtitle ||
                    "Check your product upon delivery before paying the rider."}
                </p>
              </div>
            </section>
          );
        }

        if (section.type === "reviews") {
          if (!reviews || reviews.length === 0) return null;
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <h2 className="mb-4 text-xl font-black uppercase tracking-tight text-slate-900">
                {section.title || "কাস্টমার রিভিউ"}
              </h2>
              <div className="grid gap-3.5 md:grid-cols-3">
                {reviews.slice(0, 6).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex gap-0.5 text-amber-500">
                      {Array.from({ length: Math.max(1, Math.min(5, rev.rating)) }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-slate-700">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <p className="mt-2.5 text-xs font-extrabold text-slate-900">
                      {rev.reviewer_name} · {rev.product_title}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        return null;
      })}

      {/* Mobile sticky conversion CTA bar when cart has items */}
      {itemCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm sm:hidden">
          <Link
            href={`/s/${store.slug}/checkout`}
            className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-black shadow-sm"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
            }}
          >
            <span>
              Checkout ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
            <span>৳{subtotal.toLocaleString()} →</span>
          </Link>
        </div>
      )}
    </div>
  );
}
