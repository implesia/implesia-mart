"use client";

import { useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  computeCatalogProfitSummary,
  formatCatalogWarrantySummary,
} from "@/lib/dropshipper/catalog-profit";
import { getCatalogDisplayPricing } from "@/lib/dropshipper/ux-helpers";
import { validateStoreProductSellingPrice } from "@/lib/dropshipper/store-product-helpers";
import { useI18n } from "@/lib/i18n/provider";
import type { DropshipperCatalogProduct } from "@/lib/mart-api/dropshipper";
import { importStoreProducts } from "@/lib/mart-api/dropshipper-store";

function formatTaka(n: number): string {
  return `৳${Math.round(n).toLocaleString("en-US")}`;
}

export function AddToStoreModal({
  product,
  initialPrice,
  onClose,
  onAdded,
}: {
  product: DropshipperCatalogProduct;
  initialPrice?: number;
  onClose: () => void;
  onAdded: (productId: string, sellingPrice: number) => void;
}) {
  const { locale, tx } = useI18n();
  const isBn = locale === "bn";
  const resolved = useMemo(() => getCatalogDisplayPricing(product), [product]);
  const defaultPrice = initialPrice && initialPrice > 0 ? Math.round(initialPrice) : resolved.sellingPrice;

  const [priceInput, setPriceInput] = useState<string>(String(defaultPrice));
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");

  const parsedPrice = Number(priceInput.trim());
  const validation = useMemo(
    () =>
      validateStoreProductSellingPrice({
        source: "implesia",
        rawValue: priceInput,
        wholesalePrice: product.dropshipPrice,
        minSellPrice: product.minSellPrice,
        maxSellPrice: product.maxSellPrice,
        locale,
      }),
    [locale, priceInput, product.dropshipPrice, product.maxSellPrice, product.minSellPrice],
  );

  const profitSummary = useMemo(
    () =>
      computeCatalogProfitSummary({
        sellingPrice: Number.isFinite(parsedPrice) ? parsedPrice : 0,
        wholesalePrice: product.dropshipPrice,
        estimatedFees: resolved.estimatedFees,
      }),
    [parsedPrice, product.dropshipPrice, resolved.estimatedFees],
  );

  const warrantyLabel = formatCatalogWarrantySummary({
    warrantyMonths: product.warrantyMonths,
    warrantyType: product.warrantyType,
    locale,
  });

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!validation.valid) return;
    setSubmitting(true);
    setApiError("");
    try {
      await importStoreProducts([
        {
          productId: product.id,
          sellingPrice: validation.normalizedPrice,
          isActive: true,
        },
      ]);
      onAdded(product.id, validation.normalizedPrice);
      onClose();
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : isBn
            ? "স্টোরে পণ্য যোগ করা যায়নি। আবার চেষ্টা করুন।"
            : "Failed to add product to your store. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-to-store-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleConfirm(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="add-to-store-modal-title" className="text-base font-bold text-slate-900">
              {tx("Add to My Store")}
            </h2>
            <p className="text-xs text-slate-500">
              {isBn
                ? "আপনার স্টোরের বিক্রয় মূল্য নির্ধারণ করুন এবং লাইভ লাভ দেখুন।"
                : "Set your store selling price and preview live net profit."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx("Close")}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Product Summary */}
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            {product.imageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.imageSrc}
                alt={product.title}
                className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-400">
                <MaterialIcon name="inventory_2" className="text-[22px]" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="line-clamp-2 text-sm font-bold text-slate-900">{product.title}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {product.isVerified ? (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                    <MaterialIcon name="verified" className="text-[12px]" />
                    {isBn ? "ভেরিফায়েড" : "Verified"}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-200/70 px-2 py-0.5 font-semibold text-slate-700">
                  <MaterialIcon name="shield" className="text-[12px]" />
                  {warrantyLabel}
                </span>
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                  {product.stockQuantity == null
                    ? tx("In Stock")
                    : `${product.stockQuantity} ${isBn ? "বাকি" : "left"}`}
                </span>
              </div>
            </div>
          </div>

          {/* Selling Price Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="modal-selling-price" className="text-xs font-bold text-slate-800">
                {tx("Selling Price")} (৳) *
              </label>
              <span className="text-[11px] text-slate-500">
                {isBn ? "প্রস্তাবিত:" : "Suggested:"}{" "}
                <strong className="text-slate-700">{formatTaka(resolved.sellingPrice)}</strong>
              </span>
            </div>
            <input
              id="modal-selling-price"
              type="number"
              inputMode="numeric"
              min={validation.minPrice}
              max={product.maxSellPrice ?? undefined}
              step={1}
              value={priceInput}
              onChange={(e) => {
                setPriceInput(e.target.value);
                setApiError("");
              }}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-extrabold text-slate-900 tabular-nums focus:border-[#0b5e56] focus:ring-2 focus:ring-[#0b5e56]/15 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {tx("Min:")} <strong>{formatTaka(validation.minPrice)}</strong>
                {product.maxSellPrice != null ? (
                  <>
                    {" · "}
                    {tx("Max:")} <strong>{formatTaka(product.maxSellPrice)}</strong>
                  </>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => setPriceInput(String(resolved.sellingPrice))}
                className="font-semibold text-[#0b5e56] hover:underline"
              >
                {isBn ? "প্রস্তাবিত মূল্য বসান" : "Reset to suggested"}
              </button>
            </div>
            {!validation.valid ? (
              <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                {validation.error}
              </p>
            ) : null}
          </div>

          {/* Live Profit & Margin Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>{tx("Wholesale Price")}</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatTaka(product.dropshipPrice)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>{isBn ? "আনুমানিক প্ল্যাটফর্ম ও প্যাকেজিং ফি" : "Estimated Fees"}</span>
              <span className="font-semibold text-slate-700 tabular-nums">
                {formatTaka(resolved.estimatedFees)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="font-bold text-slate-900">
                {isBn ? "নিট লাভ ও মার্জিন" : "Live Net Profit & Margin"}
              </span>
              <span
                className={`text-sm font-extrabold tabular-nums ${
                  profitSummary.isLoss
                    ? "text-rose-600"
                    : profitSummary.isLowMargin
                      ? "text-amber-600"
                      : "text-emerald-700"
                }`}
              >
                {formatTaka(profitSummary.netProfit)} ({profitSummary.marginPercent}%)
              </span>
            </div>
          </div>

          {apiError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
              {apiError}
            </p>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {tx("Cancel")}
          </button>
          <button
            type="submit"
            disabled={submitting || !validation.valid}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <MaterialIcon name="add_business" className="text-[16px]" />
            {submitting
              ? tx("Adding...")
              : isBn
                ? "স্টোরে যোগ নিশ্চিত করুন"
                : "Confirm & Add to Store"}
          </button>
        </div>
      </form>
    </div>
  );
}
