"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  createExternalProduct,
  isPlanLimitError,
  getExternalProduct,
  updateExternalProduct,
  uploadExternalProductImage,
} from "@/lib/mart-api/dropshipper-hybrid";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { MartApiError } from "@/lib/mart-api/products";
import {
  validateExternalProductForm,
  validateProductImageFile,
} from "@/lib/dropshipper/ux-helpers";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

function ExternalProductFormContent() {
  const { locale, tx } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { subscription, reloadProfile } = useDropshipperPortal();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [stock, setStock] = useState("25");
  const [weightGrams, setWeightGrams] = useState("500");
  const [sku, setSku] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editId));
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isPlanLimitErr, setIsPlanLimitErr] = useState(false);

  const maxExternal = subscription?.plan.max_external_products ?? null;
  const usedExternal = subscription?.usage.external_products_count ?? 0;
  const atQuotaLimit = !editId && maxExternal !== null && usedExternal >= maxExternal;

  useEffect(() => {
    if (!editId) return;
    const targetId = editId;
    let active = true;
    async function loadExisting() {
      setLoadingEdit(true);
      try {
        const found = await getExternalProduct(targetId);
        if (active && found) {
          setTitle(found.title);
          setDescription(found.description);
          setPrice(String(found.price));
          setCompareAtPrice(found.compare_at_price != null ? String(found.compare_at_price) : "");
          setCostPrice(found.cost_price != null ? String(found.cost_price) : "");
          setStock(String(found.stock));
          setWeightGrams(String(found.weight_grams));
          setSku(found.sku);
          setImageUrls(found.image_urls);
          setIsFeatured(found.is_featured);
          setIsActive(found.is_active);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load product.");
      } finally {
        if (active) setLoadingEdit(false);
      }
    }
    void loadExisting();
    return () => {
      active = false;
    };
  }, [editId]);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const imgErr = validateProductImageFile(file);
    if (imgErr) {
      setFieldErrors((prev) => ({ ...prev, image_urls: imgErr }));
      return;
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.image_urls;
      return next;
    });
    setUploading(true);
    setError("");
    try {
      const res = await uploadExternalProductImage(file);
      setImageUrls((prev) => [...prev, res.url]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed.";
      setFieldErrors((prev) => ({ ...prev, image_urls: msg }));
      setError(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clientErrors = validateExternalProductForm({
      title,
      price,
      compareAtPrice,
      costPrice,
      stock,
      weightGrams,
      sku,
      description,
    });
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError(tx("Please fix the highlighted fields before saving."));
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        price: Number(price),
        compare_at_price: compareAtPrice.trim() ? Number(compareAtPrice) : null,
        cost_price: costPrice.trim() ? Number(costPrice) : null,
        stock: Number(stock),
        weight_grams: weightGrams.trim() ? Number(weightGrams) : 500,
        sku: sku.trim(),
        image_urls: imageUrls,
        is_featured: isFeatured,
        is_active: isActive,
      };
      if (editId) {
        await updateExternalProduct(editId, payload);
      } else {
        await createExternalProduct(payload);
      }
      reloadProfile();
      router.push("/dropshipper/products");
    } catch (err) {
      if (err instanceof MartApiError && err.fieldErrors.length > 0) {
        const mapped: Record<string, string> = {};
        for (const fe of err.fieldErrors) {
          if (fe.field && fe.message && !mapped[fe.field]) {
            mapped[fe.field] = fe.message;
          }
        }
        setFieldErrors(mapped);
      }
      setError(err instanceof Error ? err.message : "Failed to save external product.");
      setIsPlanLimitErr(isPlanLimitError(err));
    } finally {
      setSaving(false);
    }
  }

  if (loadingEdit) {
    return <div className="p-8 text-center text-xs text-slate-500">{tx("Loading product...")}</div>;
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {editId ? tx("Edit External Product") : tx("Add External Product")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Sell your own sourced inventory directly on your branded storefront & 1-page landing funnels.")}
          </p>
        </div>

        {/* Plan Quota Meter */}
        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
          <p className="font-semibold text-slate-500">
            {tx("Plan Quota (")}{subscription?.plan.name ?? "Starter"})
          </p>
          <p className="font-bold text-[#0b5e56] tabular-nums">
            {maxExternal === null ? `${usedExternal} / Unlimited` : `${usedExternal} / ${maxExternal} used`}
          </p>
        </div>
      </div>

      {atQuotaLimit ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div>
            <p className="font-bold">{tx("External Product Limit Reached (")}{usedExternal}/{maxExternal})</p>
            <p className="mt-0.5">
              {tx("Upgrade to Growth (100 external products) or Business (Unlimited) to add more own products.")}
            </p>
          </div>
          <Link
            href="/dropshipper/billing"
            className="rounded-xl bg-[#0b5e56] px-4 py-2 font-bold text-white hover:bg-[#094c45]"
          >
            {tx("Upgrade Plan")}
          </Link>
        </div>
      ) : null}

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <span>{error}</span>
          {isPlanLimitErr ? (
            <Link
              href="/dropshipper/billing"
              className="shrink-0 rounded-lg bg-[#0b5e56] px-3 py-1.5 font-bold text-white hover:bg-[#094c45]"
            >
              {tx("Upgrade Plan")}
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-8"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Product Title *")}
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                fieldErrors.title ? "border-rose-400 focus:border-rose-500" : "border-slate-300 focus:border-[#0b5e56]"
              }`}
              placeholder={tx("e.g. Premium Leather Wallet")}
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.title)}</p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Description")}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
              placeholder={tx("Highlights, specs, sizing, and warranty details...")}
            />
            {fieldErrors.description ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.description)}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Selling Price (BDT) *")}
            </label>
            <input
              type="number"
              required
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                fieldErrors.price ? "border-rose-400 focus:border-rose-500" : "border-slate-300 focus:border-[#0b5e56]"
              }`}
              placeholder="990"
            />
            {fieldErrors.price ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.price)}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Compare-At / Regular Price (BDT)")}
            </label>
            <input
              type="number"
              min={0}
              value={compareAtPrice}
              onChange={(e) => setCompareAtPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
              placeholder="1290"
            />
            {fieldErrors.compare_at_price ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.compare_at_price)}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Your Buying Cost (BDT, Private)")}
            </label>
            <input
              type="number"
              min={0}
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
              placeholder="550"
            />
            {fieldErrors.cost_price ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.cost_price)}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Available Stock *")}
            </label>
            <input
              type="number"
              required
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                fieldErrors.stock ? "border-rose-400 focus:border-rose-500" : "border-slate-300 focus:border-[#0b5e56]"
              }`}
            />
            {fieldErrors.stock ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.stock)}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("SKU (Optional)")}</label>
            <input
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
              placeholder={tx("EXT-001")}
            />
            {fieldErrors.sku ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.sku)}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Weight (grams)")}
            </label>
            <input
              type="number"
              min={0}
              value={weightGrams}
              onChange={(e) => setWeightGrams(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
            />
            {fieldErrors.weight_grams ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{tx(fieldErrors.weight_grams)}</p>
            ) : null}
          </div>

          {/* Product Images */}
          <div className="sm:col-span-2 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">{tx("Product Photos")}</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => void handleImageUpload(e)}
              className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-[#d6f7f5] file:px-3 file:py-1.5 file:text-xs font-semibold file:text-[#0b5e56]"
            />
            {fieldErrors.image_urls ? (
              <p className="text-xs font-medium text-rose-600">{tx(fieldErrors.image_urls)}</p>
            ) : null}
            {imageUrls.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {imageUrls.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mediaUrl(url)}
                      alt={`Product ${idx + 1}`}
                      className="h-16 w-16 rounded-lg border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImageUrls((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs"
                    >
                      <MaterialIcon name="close" className="text-[12px]" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-6 sm:col-span-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#0b5e56]"
              />
              {tx("Feature on storefront homepage")}
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#0b5e56]"
              />
              {tx("Active & visible to shoppers")}
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <Link
            href="/dropshipper/products"
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {tx("Cancel")}
          </Link>
          <button
            type="submit"
            disabled={saving || uploading || atQuotaLimit}
            className="rounded-xl bg-[#0b5e56] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#094c45] disabled:opacity-50"
          >
            {saving ? tx("Saving...") : editId ? tx("Save Changes") : tx("Create External Product")}
          </button>
        </div>
      </form>

      {/* Right Column: Sticky Live Preview & Listing Guidelines */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="sticky top-20 space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-xs font-bold text-slate-900">
                {locale === "bn" ? "স্টোরফ্রন্ট প্রিভিউ" : "Live Storefront Preview"}
              </p>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                {imageUrls[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={mediaUrl(imageUrls[0])}
                    alt={title || "Product preview"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    {locale === "bn" ? "পণ্যের ছবি এখানে দেখাবে" : "Product photo preview"}
                  </div>
                )}
                <span className="absolute top-2 right-2 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                  {Number(stock) > 0
                    ? `${Number(stock)} ${locale === "bn" ? "বাকি" : "in stock"}`
                    : locale === "bn"
                      ? "স্টক নেই"
                      : "Out of stock"}
                </span>
              </div>
              <div>
                <p className="line-clamp-2 text-sm font-bold text-slate-900">
                  {title.trim() || (locale === "bn" ? "আপনার পণ্যের নাম" : "Your product title")}
                </p>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-base font-extrabold text-[#0b5e56] tabular-nums">
                    ৳{Number(price) > 0 ? Math.round(Number(price)).toLocaleString("en-US") : "0"}
                  </span>
                  {Number(compareAtPrice) > Number(price) ? (
                    <span className="text-xs text-slate-400 line-through tabular-nums">
                      ৳{Math.round(Number(compareAtPrice)).toLocaleString("en-US")}
                    </span>
                  ) : null}
                </div>
              </div>
              {Number(price) > 0 && Number(costPrice) > 0 ? (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3 py-2 text-xs">
                  <span className="font-medium text-emerald-900">
                    {locale === "bn" ? "আনুমানিক লাভ" : "Est. Margin"}
                  </span>
                  <span className="font-extrabold text-emerald-700 tabular-nums">
                    ৳{Math.round(Number(price) - Number(costPrice)).toLocaleString("en-US")} (
                    {Math.round(((Number(price) - Number(costPrice)) / Number(price)) * 100)}%)
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs text-slate-600 space-y-2">
            <p className="font-bold text-slate-800">
              {locale === "bn" ? "লিস্টিং গাইডলাইন" : "Listing Guidelines"}
            </p>
            <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
              <li>
                {locale === "bn"
                  ? "পরিষ্কার ১:১ বা ৪:৩ ছবি ব্যবহার করুন (সর্বোচ্চ ৬টি ছবি)।"
                  : "Use clear 1:1 or 4:3 product photos (up to 6 images)."}
              </li>
              <li>
                {locale === "bn"
                  ? "ক্রয় মূল্য সম্পূর্ণ প্রাইভেট — কাস্টমার কখনো দেখবে না।"
                  : "Buying cost stays private and is never shown to shoppers."}
              </li>
              <li>
                {locale === "bn"
                  ? "সেভ করার পর স্টোরফ্রন্ট ও ১-পেজ ল্যান্ডিং ফানেলে সাথে সাথে পাওয়া যাবে।"
                  : "Immediately available on your storefront and 1-page funnels once active."}
              </li>
            </ul>
          </div>
        </div>
      </aside>
      </div>
    </div>
  );
}

export default function DropshipperNewExternalProductPage() {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={<div className="p-8 text-center text-xs text-slate-500">{tx("Loading editor...")}</div>}
    >
      <ExternalProductFormContent />
    </Suspense>
  );
}
