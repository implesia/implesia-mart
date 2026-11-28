"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Truck,
  XCircle,
} from "lucide-react";

import { mediaUrl } from "@/lib/mart-api/media-url";
import type { PublicStoreProduct } from "@/lib/mart-api/public-stores";

import { useStoreCart } from "../../../_components/store-cart-context";
import {
  trackStoreAddToCart,
  trackStoreViewContent,
} from "../../../_components/store-tracking";
import { discountPercent } from "../../../_components/templates/shared";

export function StoreProductDetail({
  product,
}: {
  product: PublicStoreProduct;
}) {
  const router = useRouter();
  const { store, addItem } = useStoreCart();

  const gallery = useMemo(() => {
    const urls: string[] = [];
    const primary = mediaUrl(product.image_src);
    if (primary) urls.push(primary);
    for (const item of product.media) {
      if (item.kind === "image") {
        const u = mediaUrl(item.url);
        if (u && !urls.includes(u)) urls.push(u);
      }
    }
    return urls;
  }, [product.image_src, product.media]);

  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.is_active),
    [product.variants],
  );

  const [selectedImage, setSelectedImage] = useState(gallery[0] ?? "");
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    activeVariants[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);

  const selectedVariant = useMemo(
    () => activeVariants.find((v) => v.id === selectedVariantId) ?? null,
    [activeVariants, selectedVariantId],
  );

  const displayPrice = selectedVariant
    ? selectedVariant.selling_price
    : product.selling_price;
  const availableStock = selectedVariant
    ? selectedVariant.stock_quantity
    : product.stock_quantity;
  const isAvailable =
    product.in_stock && (availableStock === null || availableStock > 0);
  const pct = discountPercent(displayPrice, product.compare_at_price);

  useEffect(() => {
    trackStoreViewContent({
      id: product.product_id,
      name: product.title,
      value: displayPrice,
      category: product.category_name || undefined,
    });
  }, [product.product_id, product.title, product.category_name, displayPrice]);

  function handleAction(buyNow: boolean) {
    if (!isAvailable) return;
    addItem(
      {
        productId: product.product_id,
        sourceType: product.source_type ?? "implesia",
        variantId: selectedVariant?.id ?? null,
        slug: product.slug,
        title: product.title,
        variantLabel: selectedVariant?.label ?? null,
        imageSrc: product.image_src,
        unitPrice: displayPrice,
        maxStock: availableStock,
        quantity,
      },
      { openDrawer: !buyNow },
    );
    trackStoreAddToCart({
      id: product.product_id,
      name: product.title,
      value: displayPrice,
      quantity,
    });
    if (buyNow) {
      router.push(`/s/${store.slug}/checkout`);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link
        href={`/s/${store.slug}`}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to {store.brand_config.shop_name || store.slug}
      </Link>

      <div className="grid gap-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8 lg:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
            {selectedImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedImage}
                alt={product.title}
                className="h-full w-full object-cover"
              />
            ) : null}
            {pct && (
              <span
                className="absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-extrabold text-white shadow-sm"
                style={{ backgroundColor: "var(--ds-accent)" }}
              >
                -{pct}% OFF
              </span>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSelectedImage(src)}
                  className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition"
                  style={{
                    borderColor:
                      selectedImage === src ? "var(--ds-primary)" : "#E2E8F0",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={product.title}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Purchase Box */}
        <div className="flex flex-col">
          {product.category_name && (
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--ds-primary)" }}
            >
              {product.category_name}
            </span>
          )}
          <h1 className="mt-1.5 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {product.title}
          </h1>
          {product.subtitle && (
            <p className="mt-2 text-sm text-slate-500">{product.subtitle}</p>
          )}

          {/* Price */}
          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span
              className="text-3xl font-black"
              style={{ color: "var(--ds-primary)" }}
            >
              ৳{displayPrice.toLocaleString()}
            </span>
            {product.compare_at_price &&
              product.compare_at_price > displayPrice && (
                <span className="text-base font-medium text-slate-400 line-through">
                  ৳{product.compare_at_price.toLocaleString()}
                </span>
              )}
          </div>

          {/* Live Stock Badge */}
          <div className="mt-3">
            {isAvailable ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                In Stock
                {availableStock !== null && availableStock <= 10
                  ? ` · Only ${availableStock} left`
                  : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                <XCircle className="h-3.5 w-3.5" />
                Out of Stock
              </span>
            )}
          </div>

          {/* Variant Selector */}
          {activeVariants.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Option
              </p>
              <div className="flex flex-wrap gap-2">
                {activeVariants.map((variant) => {
                  const selected = variant.id === selectedVariant?.id;
                  const vOut =
                    variant.stock_quantity !== null && variant.stock_quantity <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={vOut}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className="rounded-xl border-2 px-3.5 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45"
                      style={
                        selected
                          ? {
                              borderColor: "var(--ds-primary)",
                              backgroundColor: "var(--ds-primary)",
                              color: "var(--ds-btn-text)",
                            }
                          : {
                              borderColor: "#E2E8F0",
                              backgroundColor: "#FFFFFF",
                              color: "#0F172A",
                            }
                      }
                    >
                      {variant.label} · ৳{variant.selling_price.toLocaleString()}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & CTA Buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-white disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-extrabold text-slate-900">
                {quantity}
              </span>
              <button
                type="button"
                disabled={
                  availableStock !== null && quantity >= availableStock
                }
                onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                aria-label="Increase quantity"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-white disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => handleAction(true)}
              className="flex-1 rounded-xl px-6 py-3 text-sm font-extrabold shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                backgroundColor: "var(--ds-btn)",
                color: "var(--ds-btn-text)",
              }}
            >
              {isAvailable ? "Buy Now (Cash on Delivery)" : "Out of Stock"}
            </button>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => handleAction(false)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </button>
          </div>

          {/* Trust notes */}
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0" style={{ color: "var(--ds-primary)" }} />
              <span>Fast nationwide delivery</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--ds-primary)" }}
              />
              <span>Pay on delivery (COD)</span>
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <div className="mt-6 border-t border-slate-200 pt-5">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Product Details
              </h2>
              <div className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {product.description}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
