"use client";

import { useState } from "react";
import { StoreLink as Link, useStoreHref } from "@/lib/dropshipper-storefront/preview-context";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Truck,
  Zap,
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

export function ModernTechTemplate({ store, products, reviews = [] }: StoreTemplateProps) {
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
  const mobileBanner = store.hero_config.mobile_banner_url
    ? mediaUrl(store.hero_config.mobile_banner_url)
    : heroBanner;

  function handleQuickBuy(product: PublicStoreProduct, goCheckout: boolean) {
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
      { openDrawer: !goCheckout },
    );
    trackStoreAddToCart({
      id: product.product_id,
      name: product.title,
      value: product.selling_price,
      quantity: 1,
    });
    if (goCheckout) {
      router.push(storeHref(`/s/${store.slug}/checkout`));
    }
  }

  function renderCard(product: PublicStoreProduct) {
    const pct = discountPercent(product.selling_price, product.compare_at_price);
    return (
      <article
        key={product.id}
        className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
      >
        <Link
          href={`/s/${store.slug}/products/${product.slug}`}
          className="relative aspect-square overflow-hidden bg-slate-100"
        >
          <StoreProductImage
            src={product.image_src}
            media={product.media}
            alt={product.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
          {pct && (
            <span
              className="absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[11px] font-extrabold text-white shadow-xs"
              style={{ backgroundColor: "var(--ds-accent)" }}
            >
              -{pct}%
            </span>
          )}
          {!product.in_stock && (
            <span className="absolute inset-0 flex items-center justify-center bg-slate-950/55 text-xs font-extrabold uppercase tracking-wider text-white">
              Out of Stock
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col p-3.5">
          {product.category_name && (
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {product.category_name}
            </span>
          )}
          <Link
            href={`/s/${store.slug}/products/${product.slug}`}
            className="mt-1 line-clamp-2 text-sm font-bold text-slate-900 hover:underline"
          >
            {product.title}
          </Link>

          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className="text-lg font-extrabold"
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

          <div className="mt-auto flex gap-2 pt-3">
            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() => handleQuickBuy(product, true)}
              className="flex-1 rounded-xl px-3 py-2 text-xs font-bold transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                backgroundColor: "var(--ds-btn)",
                color: "var(--ds-btn-text)",
              }}
            >
              {product.in_stock ? "Buy Now" : "Sold Out"}
            </button>
            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() => handleQuickBuy(product, false)}
              aria-label="Add to cart"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ShoppingCart className="h-4 w-4" />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-10">
      {sections.map((section) => {
        if (section.type === "hero") {
          return (
            <section
              key={section.id}
              className="relative overflow-hidden text-white"
              style={{ backgroundColor: "var(--ds-secondary)" }}
            >
              {(heroBanner || mobileBanner) && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroBanner || mobileBanner}
                    alt={store.hero_config.title || store.brand_config.shop_name}
                    className="hidden h-full w-full object-cover opacity-35 sm:block sm:absolute sm:inset-0"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mobileBanner || heroBanner}
                    alt={store.hero_config.title || store.brand_config.shop_name}
                    className="absolute inset-0 h-full w-full object-cover opacity-35 sm:hidden"
                  />
                </>
              )}
              <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
                <div className="max-w-2xl">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                    style={{ backgroundColor: "var(--ds-primary)" }}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    {store.brand_config.shop_name || store.slug}
                  </span>
                  <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
                    {store.hero_config.title ||
                      `Welcome to ${store.brand_config.shop_name || store.slug}`}
                  </h1>
                  {(store.hero_config.subtitle || store.brand_config.tagline) && (
                    <p className="mt-3 text-sm text-slate-200 sm:text-base">
                      {store.hero_config.subtitle || store.brand_config.tagline}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href={resolveStoreNavHref(store.slug, store.hero_config.cta_href || "#all-products")}
                      className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold shadow-lg transition hover:opacity-95"
                      style={{
                        backgroundColor: "var(--ds-btn)",
                        color: "var(--ds-btn-text)",
                      }}
                    >
                      {store.hero_config.cta_text || "Shop Now"}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                    <Link
                      href={`/s/${store.slug}/order-status`}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
                    >
                      Track Order
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === "trust_badges") {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {STORE_TRUST_BADGES.map((badge, idx) => (
                  <div
                    key={badge.title}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: "var(--ds-primary)" }}
                    >
                      {idx === 0 ? (
                        <ShieldCheck className="h-4 w-4" />
                      ) : idx === 1 ? (
                        <Truck className="h-4 w-4" />
                      ) : idx === 2 ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                        {tx(badge.title)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {tx(badge.subtitle)}
                      </p>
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
              <div className="mb-5 flex items-end justify-between">
                <div>
                  <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
                    {section.title || "Featured Products"}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-1 text-sm text-slate-500">{section.subtitle}</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                {featured.map(renderCard)}
              </div>
            </section>
          );
        }

        if (section.type === "categories" && categories.length > 1) {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <h2 className="mb-3 text-lg font-extrabold text-slate-900">
                {section.title || "Browse by Category"}
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="rounded-full px-4 py-1.5 text-xs font-bold transition"
                  style={
                    selectedCategory === "all"
                      ? {
                          backgroundColor: "var(--ds-primary)",
                          color: "var(--ds-btn-text)",
                        }
                      : {
                          backgroundColor: "#FFFFFF",
                          color: "#334155",
                          border: "1px solid #E2E8F0",
                        }
                  }
                >
                  All ({products.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className="rounded-full px-4 py-1.5 text-xs font-bold transition"
                    style={
                      selectedCategory === cat.slug
                        ? {
                            backgroundColor: "var(--ds-primary)",
                            color: "var(--ds-btn-text)",
                          }
                        : {
                            backgroundColor: "#FFFFFF",
                            color: "#334155",
                            border: "1px solid #E2E8F0",
                          }
                    }
                  >
                    {cat.name} ({cat.count})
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
              <div className="mb-5 flex items-end justify-between">
                <div>
                  <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
                    {section.title || "All Products"}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-1 text-sm text-slate-500">{section.subtitle}</p>
                  )}
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {filteredProducts.length} items
                </span>
              </div>
              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  No products available right now. Check back soon!
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                  {filteredProducts.map(renderCard)}
                </div>
              )}
            </section>
          );
        }

        if (section.type === "promo_banner") {
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div
                className="flex flex-col items-start justify-between gap-4 rounded-2xl p-6 text-white sm:flex-row sm:items-center sm:p-8"
                style={{ backgroundColor: "var(--ds-primary)" }}
              >
                <div>
                  <h3 className="text-xl font-black">
                    {section.title || "Nationwide Cash on Delivery"}
                  </h3>
                  <p className="mt-1 text-sm text-white/85">
                    {section.subtitle ||
                      "Order today and pay only when you receive your parcel at your doorstep."}
                  </p>
                </div>
                <a
                  href="#all-products"
                  className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-xs transition hover:bg-slate-100"
                >
                  Shop Collection
                </a>
              </div>
            </section>
          );
        }

        if (section.type === "reviews") {
          if (!reviews || reviews.length === 0) return null;
          return (
            <section key={section.id} className="mx-auto max-w-6xl px-4 sm:px-6">
              <h2 className="mb-5 text-xl font-black text-slate-900">
                {section.title || "কাস্টমারদের মতামত"}
              </h2>
              <div className="grid gap-4 md:grid-cols-3">
                {reviews.slice(0, 6).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: Math.max(1, Math.min(5, rev.rating)) }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-slate-700">&ldquo;{rev.comment}&rdquo;</p>
                    <p className="mt-3 text-xs font-bold text-slate-900">
                      {rev.reviewer_name}{" "}
                      <span className="font-normal text-slate-400">· {rev.product_title}</span>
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
