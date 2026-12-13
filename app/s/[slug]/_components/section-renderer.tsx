"use client";

import { StoreLink as Link } from "@/lib/dropshipper-storefront/preview-context";
import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import { mediaUrl } from "@/lib/mart-api/media-url";
import type {
  PublicStoreProduct,
  PublicStoreReviewItem,
  PublicStorefront,
} from "@/lib/mart-api/public-stores";
import type {
  PublicStoreVersion,
  SectionInstance,
  StyleTokens,
} from "@/lib/storefront-engine/types";

import { useStoreCart } from "./store-cart-context";
import { StoreProductImage } from "./store-product-image";
import { STORE_TRUST_BADGES, extractCategories, formatBdt } from "./templates/shared";

function radiusClass(radius?: StyleTokens["radius"]): string {
  switch (radius) {
    case "none":
      return "rounded-none";
    case "sm":
      return "rounded-md";
    case "lg":
      return "rounded-2xl";
    case "full":
      return "rounded-3xl";
    default:
      return "rounded-xl";
  }
}

function cardStyleClass(style?: StyleTokens["card_style"]): string {
  switch (style) {
    case "elevated":
      return "border border-slate-100 bg-white shadow-md";
    case "flat":
      return "bg-slate-50/70";
    default:
      return "border border-slate-200/80 bg-white";
  }
}

function buttonStyleClass(style?: StyleTokens["button_style"]): string {
  switch (style) {
    case "pill":
      return "rounded-full";
    case "outline":
      return "rounded-lg border-2 bg-transparent";
    default:
      return "rounded-lg";
  }
}

export function StoreProductCard({
  product,
  storeSlug,
  tokens,
}: {
  product: PublicStoreProduct;
  storeSlug: string;
  tokens?: Partial<StyleTokens>;
}) {
  const { tx } = useI18n();
  const { addItem } = useStoreCart();
  const [added, setAdded] = useState(false);

  const hasDiscount =
    product.compare_at_price !== null && product.compare_at_price > product.selling_price;
  const discountPct = hasDiscount
    ? Math.round(
        ((product.compare_at_price! - product.selling_price) / product.compare_at_price!) * 100,
      )
    : 0;
  const rCls = radiusClass(tokens?.radius);
  const cCls = cardStyleClass(tokens?.card_style);
  const bCls = buttonStyleClass(tokens?.button_style);

  function handleQuickAdd() {
    if (!product.in_stock) return;
    addItem({
      productId: product.product_id,
      sourceType: product.source_type ?? "implesia",
      variantId: product.variants[0]?.id ?? null,
      variantLabel: product.variants[0]?.label ?? "",
      slug: product.slug,
      title: product.title,
      imageSrc: product.image_src,
      unitPrice: product.selling_price,
      maxStock: product.stock_quantity,
      quantity: 1,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <div
      className={`group flex flex-col overflow-hidden transition hover:shadow-md ${rCls} ${cCls}`}
    >
      <Link
        href={`/s/${storeSlug}/products/${product.slug}`}
        className="relative aspect-square overflow-hidden bg-slate-100"
      >
        <StoreProductImage
          src={product.image_src}
          media={product.media}
          alt={product.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {hasDiscount ? (
          <span
            className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: "var(--ds-accent)" }}
          >
            -{discountPct}%
          </span>
        ) : null}
        {product.is_verified ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
            <MaterialIcon name="verified" className="text-[12px]" />
            {product.verified_label || tx("Verified Product")}
          </span>
        ) : null}
        {!product.in_stock ? (
          <span className="absolute inset-0 flex items-center justify-center bg-slate-900/50 text-xs font-bold text-white">
            {tx("Out of Stock")}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-3">
        {product.category_name ? (
          <span className="text-[11px] font-medium text-slate-500">{product.category_name}</span>
        ) : null}
        <Link
          href={`/s/${storeSlug}/products/${product.slug}`}
          className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900 hover:underline"
        >
          {product.title}
        </Link>

        {product.warranty_summary ? (
          <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
            <MaterialIcon name="verified_user" className="text-[13px]" />
            <span className="truncate">{product.warranty_summary}</span>
          </p>
        ) : null}

        <div className="mt-2 flex items-baseline gap-2">
          <span
            className="text-base font-extrabold tabular-nums"
            style={{ color: "var(--ds-primary)" }}
          >
            {formatBdt(product.selling_price)}
          </span>
          {hasDiscount ? (
            <span className="text-xs text-slate-400 line-through tabular-nums">
              {formatBdt(product.compare_at_price!)}
            </span>
          ) : null}
        </div>

        <div className="mt-auto pt-3">
          {product.has_variants ? (
            <Link
              href={`/s/${storeSlug}/products/${product.slug}`}
              className={`block w-full py-2 text-center text-xs font-bold transition hover:opacity-90 ${bCls}`}
              style={
                tokens?.button_style === "outline"
                  ? { borderColor: "var(--ds-btn)", color: "var(--ds-btn)" }
                  : { backgroundColor: "var(--ds-btn)", color: "var(--ds-btn-text)" }
              }
            >
              {tx("View Options")}
            </Link>
          ) : (
            <button
              type="button"
              disabled={!product.in_stock}
              onClick={handleQuickAdd}
              className={`w-full py-2 text-xs font-bold transition hover:opacity-90 disabled:opacity-40 ${bCls}`}
              style={
                tokens?.button_style === "outline"
                  ? { borderColor: "var(--ds-btn)", color: "var(--ds-btn)" }
                  : { backgroundColor: "var(--ds-btn)", color: "var(--ds-btn-text)" }
              }
            >
              {added
                ? tx("Added to Cart ✓")
                : product.in_stock
                  ? tx("Order Now")
                  : tx("Out of Stock")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function strSetting(s: Record<string, unknown>, key: string, fallback = ""): string {
  const v = s[key];
  return typeof v === "string" && v.trim() ? v.trim() : fallback;
}

function numSetting(s: Record<string, unknown>, key: string, fallback: number): number {
  const v = s[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

export function StorefrontSectionRenderer({
  store,
  version,
  products,
  reviews,
  pageKey = "home",
}: {
  store: PublicStorefront;
  version: PublicStoreVersion;
  products: PublicStoreProduct[];
  reviews: PublicStoreReviewItem[];
  pageKey?: string;
}) {
  const { tx } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [heroSlide, setHeroSlide] = useState(0);
  const tokens = version.style_tokens;
  const page = version.pages.find((p) => p.page_key === pageKey) ?? version.pages[0];
  const sections: SectionInstance[] = (page?.sections ?? []).filter((s) => s.enabled !== false);
  const categories = extractCategories(products);
  const shopName = store.brand_config.shop_name || store.slug;
  const rCls = radiusClass(tokens?.radius);
  const bCls = buttonStyleClass(tokens?.button_style);
  const headingFontCls =
    tokens?.font_heading === "playfair" ? "font-serif tracking-tight" : "font-extrabold";
  const heroPadCls =
    tokens?.density === "compact"
      ? "py-8 sm:py-10"
      : tokens?.density === "spacious"
        ? "py-14 sm:py-20"
        : "py-10 sm:py-14";

  function renderSection(sec: SectionInstance) {
    const s = sec.settings ?? {};
    switch (sec.type) {
      case "announcement_bar": {
        const text = strSetting(s, "text");
        if (!text) return null;
        return (
          <div
            key={sec.id}
            className="px-4 py-2 text-center text-xs font-semibold text-white"
            style={{
              backgroundColor:
                sec.variant === "accent" ? "var(--ds-accent)" : "var(--ds-primary)",
            }}
          >
            {text}
          </div>
        );
      }

      case "hero": {
        const slides = Array.isArray(sec.blocks) ? sec.blocks : [];
        const isSlider = sec.variant === "slider" && slides.length > 0;
        const activeSlide = isSlider ? slides[heroSlide % slides.length] : null;
        const title = strSetting(
          activeSlide ?? s,
          "title",
          strSetting(s, "title", store.hero_config.title || shopName),
        );
        const subtitle = strSetting(
          activeSlide ?? s,
          "subtitle",
          strSetting(
            s,
            "subtitle",
            store.hero_config.subtitle || store.brand_config.tagline,
          ),
        );
        const ctaText = strSetting(
          activeSlide ?? s,
          "cta_text",
          strSetting(s, "cta_text", store.hero_config.cta_text || tx("Shop Now")),
        );
        const bannerImg = mediaUrl(
          strSetting(
            activeSlide ?? s,
            "image_url",
            strSetting(s, "banner_image_url", store.hero_config.banner_image_url || ""),
          ),
        );
        const isFullBleed = sec.variant === "full_bleed";

        return (
          <section
            key={sec.id}
            className="relative overflow-hidden"
            style={{
              background: isFullBleed
                ? "var(--ds-secondary)"
                : "linear-gradient(135deg, var(--ds-primary), var(--ds-secondary))",
            }}
          >
            {isFullBleed && bannerImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={bannerImg}
                alt={title}
                className="absolute inset-0 h-full w-full object-cover opacity-35"
              />
            ) : null}
            <div
              className={`relative mx-auto grid max-w-6xl items-center gap-6 px-4 ${heroPadCls} ${
                isFullBleed ? "text-center md:grid-cols-1" : "md:grid-cols-2"
              }`}
            >
              <div className={`space-y-4 text-white ${isFullBleed ? "mx-auto max-w-2xl" : ""}`}>
                <h1 className={`text-2xl leading-tight sm:text-4xl ${headingFontCls}`}>
                  {title}
                </h1>
                {subtitle ? (
                  <p className={`text-sm text-white/85 sm:text-base ${isFullBleed ? "mx-auto max-w-xl" : "max-w-lg"}`}>
                    {subtitle}
                  </p>
                ) : null}
                <div className={`flex flex-wrap items-center gap-3 ${isFullBleed ? "justify-center" : ""}`}>
                  <a
                    href="#store-products"
                    className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold shadow-sm transition hover:opacity-95 ${bCls}`}
                    style={{
                      backgroundColor: "var(--ds-accent)",
                      color: "#ffffff",
                    }}
                  >
                    {ctaText}
                    <MaterialIcon name="arrow_forward" className="text-[16px]" />
                  </a>
                  {isSlider && slides.length > 1 ? (
                    <div className="inline-flex items-center gap-1.5">
                      {slides.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Slide ${idx + 1}`}
                          onClick={() => setHeroSlide(idx)}
                          className={`h-2.5 rounded-full transition-all ${
                            idx === heroSlide % slides.length
                              ? "w-6 bg-white"
                              : "w-2.5 bg-white/40 hover:bg-white/70"
                          }`}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
              {!isFullBleed && bannerImg ? (
                <div className={`overflow-hidden border border-white/15 bg-white/10 ${rCls}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bannerImg}
                    alt={title}
                    className="h-56 w-full object-cover sm:h-72"
                  />
                </div>
              ) : null}
            </div>
          </section>
        );
      }

      case "trust_strip": {
        const blocks =
          sec.blocks && sec.blocks.length > 0
            ? sec.blocks.map((b) => ({
                title: String(b.title || ""),
                subtitle: String(b.subtitle || ""),
              }))
            : STORE_TRUST_BADGES.map((b) => ({
                title: tx(b.title),
                subtitle: tx(b.subtitle),
              }));
        return (
          <section key={sec.id} className="mx-auto max-w-6xl px-4 py-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {blocks.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 border border-slate-200/80 bg-white p-3.5 ${rCls}`}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: "var(--ds-primary)" }}
                  >
                    <MaterialIcon name="verified" className="text-[18px]" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{item.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "category_strip": {
        if (categories.length === 0) return null;
        const title = strSetting(s, "title", tx("Categories"));
        return (
          <section key={sec.id} className="mx-auto max-w-6xl px-4 py-5">
            <h2 className="mb-3 text-base font-bold text-slate-900">{title}</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === "all"
                    ? "text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                style={
                  selectedCategory === "all" ? { backgroundColor: "var(--ds-primary)" } : undefined
                }
              >
                {tx("All Products")} ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === cat.slug
                      ? "text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                  style={
                    selectedCategory === cat.slug
                      ? { backgroundColor: "var(--ds-primary)" }
                      : undefined
                  }
                >
                  {cat.name} ({cat.count})
                </button>
              ))}
            </div>
          </section>
        );
      }

      case "product_grid": {
        const source = strSetting(s, "source", "all");
        const limit = numSetting(s, "limit", 12);
        const catSlug = strSetting(s, "category_slug", "");
        let list = products;
        if (source === "featured") {
          const feat = products.filter((p) => p.is_featured);
          list = feat.length > 0 ? feat : products;
        } else if (source === "by_category" && catSlug) {
          list = products.filter((p) => p.category_slug === catSlug);
        } else if (selectedCategory !== "all") {
          list = products.filter((p) => p.category_slug === selectedCategory);
        }
        const shown = list.slice(0, limit);
        if (shown.length === 0) return null;

        const title = strSetting(
          s,
          "title",
          source === "featured" ? tx("Featured Products") : tx("All Products"),
        );
        const subtitle = strSetting(s, "subtitle");
        const isCarousel = sec.variant === "carousel";

        return (
          <section
            key={sec.id}
            id={source === "all" ? "store-products" : undefined}
            className="mx-auto max-w-6xl px-4 py-6"
          >
            <div className="mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
              {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
            </div>
            <div
              className={
                isCarousel
                  ? "flex gap-4 overflow-x-auto pb-2 snap-x"
                  : "grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4"
              }
            >
              {shown.map((p) => (
                <div key={p.id} className={isCarousel ? "w-56 shrink-0 snap-start" : undefined}>
                  <StoreProductCard product={p} storeSlug={store.slug} tokens={tokens} />
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "promo_banner": {
        const title = strSetting(s, "title", tx("Special Offer"));
        const subtitle = strSetting(s, "subtitle");
        const ctaText = strSetting(s, "cta_text", tx("View Offers"));
        return (
          <section key={sec.id} className="mx-auto max-w-6xl px-4 py-6">
            <div
              className={`flex flex-wrap items-center justify-between gap-4 p-6 text-white ${rCls}`}
              style={{
                background: "linear-gradient(120deg, var(--ds-primary), var(--ds-accent))",
              }}
            >
              <div>
                <h2 className="text-lg font-extrabold sm:text-xl">{title}</h2>
                {subtitle ? <p className="mt-1 text-xs text-white/90">{subtitle}</p> : null}
              </div>
              <a
                href="#store-products"
                className={`bg-white px-4 py-2 text-xs font-bold text-slate-900 hover:opacity-95 ${bCls}`}
              >
                {ctaText}
              </a>
            </div>
          </section>
        );
      }

      case "real_reviews": {
        // Strictly hide when there are zero real approved reviews!
        if (!reviews || reviews.length === 0) return null;
        const title = strSetting(s, "title", tx("Customer Reviews"));
        const limit = numSetting(s, "limit", 6);
        return (
          <section key={sec.id} className="mx-auto max-w-6xl px-4 py-6">
            <h2 className="mb-4 text-lg font-extrabold text-slate-900">{title}</h2>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.slice(0, limit).map((rev) => (
                <div
                  key={rev.id}
                  className={`border border-slate-200/80 bg-white p-4 space-y-2 ${rCls}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{rev.reviewer_name}</span>
                    <span className="text-xs font-bold text-amber-500">
                      {"★".repeat(Math.max(1, Math.min(5, rev.rating)))}
                    </span>
                  </div>
                  {rev.headline ? (
                    <p className="text-xs font-semibold text-slate-800">{rev.headline}</p>
                  ) : null}
                  <p className="text-xs leading-relaxed text-slate-600">{rev.comment}</p>
                  <p className="text-[11px] text-slate-400">{rev.product_title}</p>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "faq": {
        if (!sec.blocks || sec.blocks.length === 0) return null;
        const title = strSetting(s, "title", tx("Frequently Asked Questions"));
        return (
          <section key={sec.id} className="mx-auto max-w-4xl px-4 py-6">
            <h2 className="mb-4 text-lg font-extrabold text-slate-900">{title}</h2>
            <div className="space-y-2.5">
              {sec.blocks.map((blk, idx) => (
                <details
                  key={blk.id || idx}
                  className={`border border-slate-200 bg-white p-3.5 ${rCls}`}
                >
                  <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                    {String(blk.question || "")}
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {String(blk.answer || "")}
                  </p>
                </details>
              ))}
            </div>
          </section>
        );
      }

      case "rich_text": {
        const title = strSetting(s, "title");
        const htmlStr = strSetting(s, "html");
        if (!title && !htmlStr) return null;
        return (
          <section key={sec.id} className="mx-auto max-w-4xl px-4 py-6">
            {title ? <h2 className="mb-3 text-lg font-extrabold text-slate-900">{title}</h2> : null}
            {htmlStr ? (
              <div
                className="prose prose-sm max-w-none text-slate-700"
                dangerouslySetInnerHTML={{ __html: htmlStr }}
              />
            ) : null}
          </section>
        );
      }

      case "newsletter_whatsapp": {
        const wa = store.brand_config.whatsapp || store.brand_config.phone;
        if (!wa) return null;
        const digits = wa.replace(/\D/g, "");
        const waHref = `https://wa.me/${digits.startsWith("88") ? digits : `88${digits}`}`;
        const title = strSetting(s, "title", tx("Message us on WhatsApp for orders or inquiries"));
        const ctaText = strSetting(s, "cta_text", tx("Chat on WhatsApp"));
        return (
          <section key={sec.id} className="mx-auto max-w-6xl px-4 py-6">
            <div
              className={`flex flex-wrap items-center justify-between gap-4 border border-emerald-200 bg-emerald-50 p-5 ${rCls}`}
            >
              <p className="text-sm font-bold text-emerald-950">{title}</p>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 bg-[#25D366] px-4 py-2 text-xs font-bold text-white hover:opacity-95 ${bCls}`}
              >
                <MaterialIcon name="chat" className="text-[15px]" />
                {ctaText}
              </a>
            </div>
          </section>
        );
      }

      default:
        return null;
    }
  }

  return <div className="space-y-2 pb-10">{sections.map(renderSection)}</div>;
}
