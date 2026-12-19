"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  computeCatalogProfitSummary,
  formatCatalogWarrantySummary,
} from "@/lib/dropshipper/catalog-profit";
import { getCatalogDisplayPricing } from "@/lib/dropshipper/ux-helpers";
import { validateStoreProductSellingPrice } from "@/lib/dropshipper/store-product-helpers";
import { useI18n } from "@/lib/i18n/provider";
import {
  getDropshipperCatalogProduct,
  type DropshipperCatalogProductDetail,
} from "@/lib/mart-api/dropshipper";
import { buildStoreBaseUrl } from "@/lib/mart-api/dropshipper-marketing";

import { AddToStoreModal } from "../../_components/add-to-store-modal";
import { CatalogShareKitModal } from "../../_components/catalog-share-kit-modal";
import { useDropshipperPortal } from "../../_components/dropshipper-shell";

function formatTaka(n: number): string {
  return `৳${Math.round(n).toLocaleString("en-US")}`;
}

export default function DropshipperCatalogDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = typeof params?.id === "string" ? params.id : "";
  const { locale, tx } = useI18n();
  const isBn = locale === "bn";
  const { profile, storeSlug } = useDropshipperPortal();
  const storeBaseUrl = buildStoreBaseUrl(storeSlug || profile.shopSlug);

  const [product, setProduct] = useState<DropshipperCatalogProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [calcPrice, setCalcPrice] = useState<string>("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [addedToast, setAddedToast] = useState("");

  useEffect(() => {
    if (!productId) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await getDropshipperCatalogProduct(productId);
        if (!active) return;
        setProduct(res);
        setActiveMediaIdx(0);
        const firstVar = res.variants.find((v) => v.isActive) ?? null;
        setSelectedVariantId(firstVar?.id ?? null);
        const resolved = getCatalogDisplayPricing(res);
        setCalcPrice(String(resolved.sellingPrice));
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : isBn
              ? "পণ্যের তথ্য লোড করা যায়নি।"
              : "Failed to load product details.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [isBn, productId]);

  const gallery = useMemo(() => {
    if (!product) return [];
    if (product.media.length > 0) return product.media;
    if (product.imageSrc) {
      return [
        {
          kind: "image" as const,
          url: product.imageSrc,
          youtubeId: "",
          thumbnail: product.imageSrc,
          alt: product.title,
        },
      ];
    }
    return [];
  }, [product]);

  const activeVariant = useMemo(
    () => product?.variants.find((v) => v.id === selectedVariantId) ?? null,
    [product, selectedVariantId],
  );

  const resolved = useMemo(
    () => (product ? getCatalogDisplayPricing(product) : null),
    [product],
  );

  const effectiveWholesale = activeVariant?.dropshipPrice ?? product?.dropshipPrice ?? 0;
  const effectiveStock = activeVariant?.stockQuantity ?? product?.stockQuantity ?? null;
  const parsedCalcPrice = Number(calcPrice.trim());

  const validation = useMemo(() => {
    if (!product) return null;
    return validateStoreProductSellingPrice({
      source: "implesia",
      rawValue: calcPrice,
      wholesalePrice: effectiveWholesale,
      minSellPrice: product.minSellPrice,
      maxSellPrice: product.maxSellPrice,
      locale,
    });
  }, [calcPrice, effectiveWholesale, locale, product]);

  const profitSummary = useMemo(
    () =>
      computeCatalogProfitSummary({
        sellingPrice: Number.isFinite(parsedCalcPrice) ? parsedCalcPrice : 0,
        wholesalePrice: effectiveWholesale,
        estimatedFees: resolved?.estimatedFees ?? 0,
      }),
    [effectiveWholesale, parsedCalcPrice, resolved?.estimatedFees],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="aspect-square animate-pulse rounded-2xl bg-slate-200 lg:col-span-5" />
          <div className="space-y-4 lg:col-span-7">
            <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center space-y-4">
        <MaterialIcon name="error" className="text-[36px] text-rose-500" />
        <p className="text-sm font-bold text-rose-800">
          {error || (isBn ? "পণ্যটি পাওয়া যায়নি।" : "Catalog product not found.")}
        </p>
        <Link
          href="/dropshipper/catalog"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
        >
          <MaterialIcon name="arrow_back" className="text-[16px]" />
          {isBn ? "ক্যাটালগে ফিরে যান" : "Back to Catalog"}
        </Link>
      </div>
    );
  }

  const activeMedia = gallery[activeMediaIdx] ?? gallery[0];
  const warrantySummary = formatCatalogWarrantySummary({
    warrantyMonths: product.warrantyMonths,
    warrantyType: product.warrantyType,
    locale,
  });
  const warrantyCovered = isBn
    ? product.warrantyCoveredBn || product.warrantyCoveredEn
    : product.warrantyCoveredEn || product.warrantyCoveredBn;
  const warrantyExcluded = isBn
    ? product.warrantyExcludedBn || product.warrantyExcludedEn
    : product.warrantyExcludedEn || product.warrantyExcludedBn;

  return (
    <div className="w-full space-y-6">
      {/* Breadcrumb & Quick Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex items-center gap-1.5 text-xs text-slate-500">
          <Link href="/dropshipper/catalog" className="font-semibold text-[#0b5e56] hover:underline">
            {tx("Wholesale Catalog")}
          </Link>
          <span>/</span>
          {product.categoryName ? (
            <>
              <span>{product.categoryName}</span>
              <span>/</span>
            </>
          ) : null}
          <span className="truncate max-w-[260px] font-medium text-slate-800">{product.title}</span>
        </nav>

        <Link
          href="/dropshipper/catalog"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <MaterialIcon name="arrow_back" className="text-[15px]" />
          {isBn ? "সব পণ্য" : "All Catalog"}
        </Link>
      </div>

      {addedToast ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span>{addedToast}</span>
          <Link href="/dropshipper/products" className="font-bold underline">
            {isBn ? "আমার স্টোর পণ্য দেখুন →" : "View My Store Products →"}
          </Link>
        </div>
      ) : null}

      {/* Main 2-Column Hero */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Gallery */}
        <div className="space-y-3 lg:col-span-5">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {activeMedia?.kind === "youtube" && activeMedia.youtubeId ? (
              <iframe
                src={`https://www.youtube.com/embed/${encodeURIComponent(activeMedia.youtubeId)}`}
                title={product.title}
                className="h-full w-full"
                allowFullScreen
              />
            ) : activeMedia?.kind === "video" && activeMedia.url ? (
              <video src={activeMedia.url} controls className="h-full w-full object-cover" />
            ) : activeMedia?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeMedia.url}
                alt={activeMedia.alt || product.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400">
                <MaterialIcon name="inventory_2" className="text-[48px]" />
              </div>
            )}

            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              {product.isVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                  <MaterialIcon name="verified" className="text-[14px]" />
                  {isBn ? "ইমপ্লেসিয়া ভেরিফায়েড" : "Implesia Verified"}
                </span>
              ) : null}
            </div>
            <span className="absolute top-3 right-3 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
              {effectiveStock == null
                ? tx("In Stock")
                : `${effectiveStock} ${isBn ? "বাকি" : "left"}`}
            </span>
          </div>

          {gallery.length > 1 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {gallery.map((m, idx) => (
                <button
                  key={`${m.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveMediaIdx(idx)}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    idx === activeMediaIdx
                      ? "border-[#0b5e56] ring-2 ring-[#0b5e56]/20"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {m.thumbnail || m.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.thumbnail || m.url}
                      alt={m.alt || product.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center bg-slate-100 text-slate-500">
                      <MaterialIcon name="play_circle" className="text-[20px]" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Right: Info, Variants, Live Profit Calculator & Actions */}
        <div className="space-y-5 lg:col-span-7">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.categoryName ? (
                <span className="rounded-full bg-[#d6f7f5] px-2.5 py-0.5 font-bold text-[#0b5e56]">
                  {product.categoryName}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                <MaterialIcon name="shield" className="text-[13px]" />
                {warrantySummary}
              </span>
              {product.weightGrams ? (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                  {tx("Weight:")} {product.weightGrams}g
                </span>
              ) : null}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {product.title}
            </h1>
            {product.subtitle || product.tagline ? (
              <p className="text-sm text-slate-600">{product.subtitle || product.tagline}</p>
            ) : null}
          </div>

          {/* Pricing KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-500">{tx("Wholesale Price")}</p>
              <p className="mt-1 text-lg font-extrabold text-indigo-700 tabular-nums">
                {formatTaka(effectiveWholesale)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-500">
                {isBn ? "প্রস্তাবিত বিক্রয়" : "Suggested Sell"}
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                {formatTaka(resolved?.sellingPrice ?? product.suggestedRetailPrice)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-500">
                {isBn ? "সর্বনিম্ন / সর্বোচ্চ" : "Min / Max Price"}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800 tabular-nums">
                {formatTaka(validation?.minPrice ?? effectiveWholesale)}
                {product.maxSellPrice ? ` – ${formatTaka(product.maxSellPrice)}` : "+"}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <p className="text-[11px] font-semibold text-emerald-800">
                {isBn ? "আনুমানিক লাভ" : "Est. Profit"}
              </p>
              <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums">
                {formatTaka(profitSummary.netProfit)}
              </p>
            </div>
          </div>

          {/* Variants Picker */}
          {product.hasVariants && product.variants.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <p className="text-xs font-bold text-slate-800">
                {isBn ? "ভ্যারিয়েন্ট অপশন" : "Available Variants"} ({product.variants.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const selected = selectedVariantId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? "border-[#0b5e56] bg-[#d6f7f5]/60 text-[#0b5e56]"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {v.label || v.sku} · {formatTaka(v.dropshipPrice)}
                      {v.stockQuantity != null ? ` (${v.stockQuantity})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Live Profit Calculator */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {isBn ? "লাইভ প্রফিট ক্যালকুলেটর" : "Live Profit Calculator"}
              </h2>
              <span className="text-[11px] text-slate-500">
                {isBn ? "ফি:" : "Est. Fees:"}{" "}
                <strong>{formatTaka(resolved?.estimatedFees ?? 0)}</strong>
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="detail-calc-price"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  {isBn ? "আপনার বিক্রয় মূল্য (৳)" : "Your Selling Price (৳)"}
                </label>
                <input
                  id="detail-calc-price"
                  type="number"
                  inputMode="numeric"
                  step={1}
                  min={validation?.minPrice ?? 1}
                  max={product.maxSellPrice ?? undefined}
                  value={calcPrice}
                  onChange={(e) => setCalcPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-extrabold text-slate-900 tabular-nums focus:border-[#0b5e56] focus:outline-none"
                />
              </div>
              <div className="flex flex-col justify-center rounded-xl bg-slate-50 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">
                  {isBn ? "প্রতি পিসে নিট লাভ ও মার্জিন" : "Net Profit & Margin / Unit"}
                </p>
                <p
                  className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                    profitSummary.isLoss
                      ? "text-rose-600"
                      : profitSummary.isLowMargin
                        ? "text-amber-600"
                        : "text-emerald-700"
                  }`}
                >
                  {formatTaka(profitSummary.netProfit)} ({profitSummary.marginPercent}%)
                </p>
              </div>
            </div>
            {validation && !validation.valid ? (
              <p className="text-xs font-semibold text-rose-600">{validation.error}</p>
            ) : null}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b5e56] px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#094c45]"
            >
              <MaterialIcon name="add_business" className="text-[18px]" />
              {tx("Add to My Store")}
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm font-bold text-indigo-700 hover:bg-indigo-100/70"
            >
              <MaterialIcon name="share" className="text-[18px]" />
              {tx("Share Kit")}
            </button>
            <Link
              href={`/dropshipper/orders/new?product=${encodeURIComponent(product.id)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50"
            >
              <MaterialIcon name="shopping_bag" className="text-[18px]" />
              {tx("Order Now")}
            </Link>
          </div>
        </div>
      </div>

      {/* Lower Details Grid: Description + Specs + Warranty */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">
            {isBn ? "পণ্যের বিস্তারিত বিবরণ" : "Product Description"}
          </h2>
          {product.description ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {product.description}
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              {isBn ? "বিস্তারিত বিবরণ এখনো যোগ করা হয়নি।" : "No detailed description provided yet."}
            </p>
          )}
          {product.highlights.length > 0 ? (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {isBn ? "মূল বৈশিষ্ট্যসমূহ" : "Key Highlights"}
              </h3>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {product.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                    <MaterialIcon
                      name="check_circle"
                      className="mt-0.5 shrink-0 text-[14px] text-[#0b5e56]"
                    />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <div className="space-y-6 lg:col-span-5">
          {product.specs.length > 0 ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                {isBn ? "স্পেসিফিকেশন" : "Specifications"}
              </h2>
              <dl className="divide-y divide-slate-100 text-xs">
                {product.specs.map((spec, idx) => (
                  <div key={`${spec.label}-${idx}`} className="flex justify-between gap-4 py-2">
                    <dt className="font-medium text-slate-500">{spec.label}</dt>
                    <dd className="text-right font-semibold text-slate-900">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {isBn ? "ওয়ারেন্টি ও গুণগত মান" : "Warranty & Quality"}
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                {warrantySummary}
              </span>
            </div>
            {warrantyCovered ? (
              <div className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <p className="font-bold">{isBn ? "যা কভার করবে:" : "Covered:"}</p>
                <p className="mt-0.5 text-emerald-800">{warrantyCovered}</p>
              </div>
            ) : null}
            {warrantyExcluded ? (
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                <p className="font-bold">{isBn ? "যা কভার করবে না:" : "Not Covered:"}</p>
                <p className="mt-0.5 text-slate-600">{warrantyExcluded}</p>
              </div>
            ) : null}
            <p className="text-[11px] text-slate-500">
              {isBn
                ? `ডেলিভারির ${product.warrantyClaimWindowDays} দিনের মধ্যে ক্লেইম রিপোর্ট করা যাবে।`
                : `Claim window: within ${product.warrantyClaimWindowDays} days of delivery.`}
            </p>
          </section>
        </div>
      </div>

      {showAddModal ? (
        <AddToStoreModal
          product={product}
          initialPrice={validation?.valid ? validation.normalizedPrice : undefined}
          onClose={() => setShowAddModal(false)}
          onAdded={(_id, savedPrice) => {
            setAddedToast(
              isBn
                ? `পণ্যটি ${formatTaka(savedPrice)} বিক্রয় মূল্যে আপনার স্টোরে যোগ হয়েছে।`
                : `Added to your store at ${formatTaka(savedPrice)}.`,
            );
          }}
        />
      ) : null}

      {showShareModal ? (
        <CatalogShareKitModal
          productId={product.id}
          title={product.title}
          imageSrc={product.imageSrc ?? ""}
          suggestedPrice={product.suggestedRetailPrice}
          storeUrl={`${storeBaseUrl}/products/${product.slug}`}
          shopName={profile.shopName}
          onClose={() => setShowShareModal(false)}
        />
      ) : null}
    </div>
  );
}
