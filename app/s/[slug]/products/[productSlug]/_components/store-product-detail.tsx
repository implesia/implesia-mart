"use client";

import { StoreLink as Link, useStoreHref } from "@/lib/dropshipper-storefront/preview-context";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  quotePublicStoreOrder,
  type PublicStoreProduct,
  type PublicStoreReviewItem,
} from "@/lib/mart-api/public-stores";

import { StoreProductCard } from "../../../_components/section-renderer";
import { useStoreCart } from "../../../_components/store-cart-context";
import { StoreProductImage } from "../../../_components/store-product-image";
import { trackStoreAddToCart, trackStoreViewContent } from "../../../_components/store-tracking";
import { STORE_TRUST_BADGES, formatBdt } from "../../../_components/templates/shared";

const QUICK_DISTRICTS = ["Dhaka", "Chattogram", "Sylhet", "Rajshahi", "Khulna", "Gazipur", "Narayanganj"];

export function StoreProductDetail({
  product,
  relatedProducts = [],
  reviews = [],
}: {
  product: PublicStoreProduct;
  relatedProducts?: PublicStoreProduct[];
  reviews?: PublicStoreReviewItem[];
}) {
  const { locale, tx } = useI18n();
  const router = useRouter();
  const storeHref = useStoreHref();
  const { store, addItem } = useStoreCart();

  const gallery = useMemo(() => {
    const imgs: Array<{ url: string; alt: string }> = [];
    const seen = new Set<string>();
    const add = (raw: string | null | undefined, alt: string) => {
      const u = mediaUrl(raw);
      if (u && !seen.has(u)) {
        seen.add(u);
        imgs.push({ url: u, alt });
      }
    };
    add(product.image_src, product.title);
    for (const m of product.media ?? []) {
      if (m.kind === "image") add(m.url, m.alt || product.title);
    }
    return imgs;
  }, [product]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants.find((v) => v.is_active)?.id ?? null,
  );
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [district, setDistrict] = useState("Dhaka");
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "specs" | "faq" | "reviews">("overview");

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0] ?? null;
  const activePrice = selectedVariant?.selling_price ?? product.selling_price;
  const hasDiscount =
    product.compare_at_price !== null && product.compare_at_price > activePrice;
  const savePct = hasDiscount
    ? Math.round(((product.compare_at_price! - activePrice) / product.compare_at_price!) * 100)
    : 0;

  const highlights = product.highlights ?? [];
  const specs = product.specs ?? [];
  const faqs = product.faqs ?? [];

  useEffect(() => {
    trackStoreViewContent({
      id: product.product_id,
      name: product.title,
      value: activePrice,
    });
  }, [product.product_id, product.title, activePrice]);

  useEffect(() => {
    let active = true;
    quotePublicStoreOrder(store.slug, {
      items: [
        {
          source_type: product.source_type ?? "implesia",
          product_id: product.product_id,
          variant_id: selectedVariant?.id ?? null,
          quantity: qty,
        },
      ],
      district,
    })
      .then((q) => {
        if (active) setDeliveryFee(q.shipping);
      })
      .catch(() => {
        if (active) setDeliveryFee(null);
      });
    return () => {
      active = false;
    };
  }, [store.slug, product.product_id, product.source_type, selectedVariant?.id, qty, district]);

  function handleAdd(goCheckout: boolean) {
    if (!product.in_stock) return;
    addItem(
      {
        productId: product.product_id,
        sourceType: product.source_type ?? "implesia",
        variantId: selectedVariant?.id ?? null,
        variantLabel: selectedVariant?.label ?? null,
        slug: product.slug,
        title: product.title,
        imageSrc: product.image_src,
        unitPrice: activePrice,
        maxStock: selectedVariant?.stock_quantity ?? product.stock_quantity,
        quantity: qty,
      },
      { openDrawer: !goCheckout },
    );
    trackStoreAddToCart({
      id: product.product_id,
      name: product.title,
      value: activePrice * qty,
      quantity: qty,
    });
    if (goCheckout) {
      router.push(storeHref(`/s/${store.slug}/checkout`));
    } else {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  }

  const rawWa = store.brand_config.whatsapp || store.brand_config.phone || "";
  const waDigits = rawWa.replace(/\D/g, "");
  const waHref = waDigits
    ? `https://wa.me/${waDigits.startsWith("88") ? waDigits : `88${waDigits}`}?text=${encodeURIComponent(
        locale === "bn"
          ? `আসসালামু আলাইকুম, "${product.title}" (${formatBdt(activePrice)}) পণ্যটি সম্পর্কে জানতে চাই।`
          : `Hello, I have a question about "${product.title}" (${formatBdt(activePrice)}).`,
      )}`
    : "";

  const availableTabs: Array<{ key: "overview" | "specs" | "faq" | "reviews"; label: string }> = [
    { key: "overview", label: tx("Description") },
    ...(specs.length > 0 ? [{ key: "specs" as const, label: tx("Specifications") }] : []),
    ...(faqs.length > 0 ? [{ key: "faq" as const, label: tx("FAQ") }] : []),
    ...(reviews.length > 0
      ? [{ key: "reviews" as const, label: `${tx("Reviews")} (${reviews.length})` }]
      : []),
  ];

  const activeImageUrl = gallery[activeIdx]?.url ?? product.image_src;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 sm:pb-12 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link href={`/s/${store.slug}`} className="hover:text-slate-900">
          {tx("Home")}
        </Link>
        <span>/</span>
        {product.category_name ? (
          <>
            <span>{product.category_name}</span>
            <span>/</span>
          </>
        ) : null}
        <span className="truncate font-medium text-slate-800">{product.title}</span>
      </nav>

      {/* Top Grid: Gallery + Buy Box */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Gallery with tap-to-zoom */}
        <div className="lg:col-span-6 space-y-3">
          <button
            type="button"
            onClick={() => gallery.length > 0 && setZoomOpen(true)}
            className="group relative block aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
            aria-label={tx("Zoom image")}
          >
            <StoreProductImage
              src={activeImageUrl}
              media={product.media}
              alt={product.title}
              priority
              className="h-full w-full object-cover transition duration-300 group-hover:scale-103"
            />
            {gallery.length > 0 ? (
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-1 text-[11px] font-semibold text-white">
                <MaterialIcon name="zoom_in" className="text-[14px]" />
                {tx("Zoom")}
              </span>
            ) : null}
          </button>

          {gallery.length > 1 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {gallery.map((g, idx) => (
                <button
                  key={g.url}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-slate-100 ${
                    idx === activeIdx ? "border-slate-900" : "border-transparent opacity-75"
                  }`}
                >
                  <StoreProductImage src={g.url} alt={g.alt} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Buy Box */}
        <div className="lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {product.category_name ? (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  {product.category_name}
                </span>
              ) : null}
              {product.is_verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                  <MaterialIcon name="verified" className="text-[13px]" />
                  {product.verified_label || tx("Verified Product")}
                </span>
              ) : null}
            </div>

            <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{product.title}</h1>
            {product.subtitle ? (
              <p className="text-sm text-slate-600">{product.subtitle}</p>
            ) : null}
          </div>

          {/* Price + Save % */}
          <div className="flex flex-wrap items-baseline gap-3">
            <span
              className="text-3xl font-black tabular-nums"
              style={{ color: "var(--ds-primary)" }}
            >
              {formatBdt(activePrice)}
            </span>
            {hasDiscount ? (
              <>
                <span className="text-base text-slate-400 line-through tabular-nums">
                  {formatBdt(product.compare_at_price!)}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                  style={{ backgroundColor: "var(--ds-accent)" }}
                >
                  {savePct}% {tx("OFF")}
                </span>
              </>
            ) : null}
          </div>

          {/* Optional Warranty Slot */}
          {product.warranty_summary ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              <MaterialIcon name="verified_user" className="text-[18px] text-emerald-700" />
              <span>{product.warranty_summary}</span>
            </div>
          ) : null}

          {/* Variants */}
          {product.variants.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">{tx("Select Variant")}</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const selected = v.id === selectedVariant?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {v.label || v.sku}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Quantity + Primary CTAs */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                aria-label={tx("Decrease quantity")}
              >
                −
              </button>
              <span className="min-w-[2.5rem] text-center text-sm font-bold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(20, q + 1))}
                className="px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                aria-label={tx("Increase quantity")}
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() => handleAdd(true)}
              className="flex-1 rounded-xl px-5 py-3 text-sm font-bold shadow-xs transition hover:opacity-95 disabled:opacity-40"
              style={{ backgroundColor: "var(--ds-btn)", color: "var(--ds-btn-text)" }}
            >
              {product.in_stock ? tx("Order Now (COD)") : tx("Out of Stock")}
            </button>

            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() => handleAdd(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
            >
              {added ? tx("Added ✓") : tx("Add to Cart")}
            </button>
          </div>

          {/* Ask on WhatsApp */}
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <MaterialIcon name="chat" className="text-[16px]" />
              {tx("Ask on WhatsApp")}
            </a>
          ) : null}

          {/* District-Based Delivery Estimate */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <MaterialIcon name="local_shipping" className="text-[16px] text-slate-600" />
                {tx("Check Delivery Charge")}
              </div>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
              >
                {QUICK_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-600">
              {deliveryFee !== null
                ? locale === "bn"
                  ? `${district}-এ আনুমানিক ডেলিভারি চার্জ: ${formatBdt(deliveryFee)} (ক্যাশ অন ডেলিভারি)`
                  : `Estimated delivery charge to ${district}: ${formatBdt(deliveryFee)} (Cash on Delivery)`
                : tx("Fast home delivery with Cash on Delivery nationwide across Bangladesh.")}
            </p>
          </div>

          {/* Highlights (hidden when empty) */}
          {highlights.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                {tx("Key Highlights")}
              </h2>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {highlights.map((hl, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <MaterialIcon
                      name="check_circle"
                      className="mt-0.5 text-[15px] text-emerald-600 shrink-0"
                    />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Trust Tiles */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {STORE_TRUST_BADGES.slice(0, 4).map((b) => (
              <div
                key={b.title}
                className="rounded-xl border border-slate-200/80 bg-white p-2.5"
              >
                <p className="text-[11px] font-bold text-slate-900">{tx(b.title)}</p>
                <p className="text-[10px] text-slate-500">{tx(b.subtitle)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs: Overview / Specs / FAQ / Reviews (hides empty tabs) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
          {availableTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === t.key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="pt-4">
          {activeTab === "overview" ? (
            <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {product.description || product.subtitle || product.title}
            </div>
          ) : null}

          {activeTab === "specs" && specs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-100">
                  {specs.map((row, idx) => (
                    <tr key={idx}>
                      <th className="w-44 py-2 pr-4 font-semibold text-slate-600">{row.label}</th>
                      <td className="py-2 text-slate-900">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "faq" && faqs.length > 0 ? (
            <div className="space-y-2.5">
              {faqs.map((f, idx) => (
                <details
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <summary className="cursor-pointer text-xs font-bold text-slate-900">
                    {f.question}
                  </summary>
                  <p className="mt-1.5 text-xs text-slate-600">{f.answer}</p>
                </details>
              ))}
            </div>
          ) : null}

          {activeTab === "reviews" && reviews.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-1.5"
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
                  <p className="text-xs text-slate-600">{rev.comment}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Related Products from Same Store */}
      {relatedProducts.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">{tx("More Products")}</h2>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            {relatedProducts.slice(0, 4).map((rp) => (
              <StoreProductCard
                key={rp.id}
                product={rp}
                storeSlug={store.slug}
                tokens={store.published_version?.style_tokens}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Mobile Sticky Buy Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm sm:hidden">
        <div>
          <p className="text-[10px] text-slate-500">{tx("Price")}</p>
          <p className="text-base font-extrabold tabular-nums" style={{ color: "var(--ds-primary)" }}>
            {formatBdt(activePrice)}
          </p>
        </div>
        <button
          type="button"
          disabled={!product.in_stock}
          onClick={() => handleAdd(true)}
          className="flex-1 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40"
          style={{ backgroundColor: "var(--ds-btn)", color: "var(--ds-btn-text)" }}
        >
          {product.in_stock ? tx("Order Now (COD)") : tx("Out of Stock")}
        </button>
      </div>

      {/* Tap-to-Zoom Lightbox */}
      {zoomOpen && activeImageUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label={tx("Close")}
          >
            <MaterialIcon name="close" className="text-[22px]" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeImageUrl}
            alt={product.title}
            className="max-h-[88vh] max-w-full rounded-xl object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}
