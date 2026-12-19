"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { validateSellingPrice } from "@/lib/dropshipper/helpers";
import {
  getDropshipperCatalog,
  type DropshipperCatalogProduct,
} from "@/lib/mart-api/dropshipper";
import {
  importStoreProducts,
  removeStoreProduct,
  TRACKING_REGEX,
  updateMyStoreSeoTracking,
  updateStoreProduct,
  uploadStoreMedia,
  type DropshipperStore,
  type DropshipperStoreProduct,
} from "@/lib/mart-api/dropshipper-store";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

export function StoreProductsTab({
  products,
  onProductsChange,
  onToast,
  onError,
}: {
  products: DropshipperStoreProduct[];
  onProductsChange: (next: DropshipperStoreProduct[]) => void;
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { tx } = useI18n();
  const [importOpen, setImportOpen] = useState(false);
  const [catalog, setCatalog] = useState<DropshipperCatalogProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [selectedMap, setSelectedMap] = useState<
    Record<string, { sellingPrice: number; compareAtPrice: string }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!importOpen) return;
    let active = true;
    async function load() {
      setLoadingCatalog(true);
      try {
        const res = await getDropshipperCatalog({ page: 1, pageSize: 60 });
        if (active) setCatalog(res.items);
      } catch {
        /* ignore */
      } finally {
        if (active) setLoadingCatalog(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [importOpen]);

  function toggleCatalogItem(p: DropshipperCatalogProduct) {
    setSelectedMap((prev) => {
      if (prev[p.id]) {
        const copy = { ...prev };
        delete copy[p.id];
        return copy;
      }
      const defaultSell = Math.max(
        p.suggestedRetailPrice,
        p.minSellPrice ?? 0,
        p.dropshipPrice,
      );
      return {
        ...prev,
        [p.id]: { sellingPrice: defaultSell, compareAtPrice: "" },
      };
    });
  }

  async function handleImportSubmit() {
    const entries = Object.entries(selectedMap);
    if (entries.length === 0) return;
    setImporting(true);
    onError("");
    try {
      const res = await importStoreProducts(
        entries.map(([productId, cfg]) => ({
          productId,
          sellingPrice: cfg.sellingPrice,
          compareAtPrice: cfg.compareAtPrice.trim() ? Number(cfg.compareAtPrice) : null,
          isActive: true,
        })),
      );
      onProductsChange(res.items);
      setSelectedMap({});
      setImportOpen(false);
      onToast(`Imported ${entries.length} product(s) to your storefront.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to import products.");
    } finally {
      setImporting(false);
    }
  }

  async function handleQuickPatch(
    item: DropshipperStoreProduct,
    patch: { sellingPrice?: number; isFeatured?: boolean; isActive?: boolean },
  ) {
    setBusyId(item.id);
    onError("");
    try {
      const updated = await updateStoreProduct(item.id, patch);
      onProductsChange(products.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update product.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(id: string) {
    setBusyId(id);
    onError("");
    try {
      await removeStoreProduct(id);
      onProductsChange(products.filter((p) => p.id !== id));
      onToast("Product removed from storefront.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to remove product.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {tx("My Store Products (")}{products.length})
          </h2>
          <p className="text-xs text-slate-500">
            {tx("Import dropship products from Implesia Mart and set your own retail selling prices.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
        >
          <MaterialIcon name="add" className="text-[16px]" />
          {tx("Import from Catalog")}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 font-semibold text-slate-500">
                <th className="px-4 py-2.5">{tx("Product")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Wholesale")}</th>
                <th className="px-3 py-2.5">{tx("Your Selling Price")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Est. Profit")}</th>
                <th className="px-3 py-2.5">{tx("Live Stock")}</th>
                <th className="px-3 py-2.5 text-center">{tx("Featured")}</th>
                <th className="px-3 py-2.5 text-center">{tx("Active")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    {tx("No products imported yet. Click &ldquo;Import from Catalog&rdquo; to populate your storefront!")}
                  </td>
                </tr>
              ) : (
                products.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        {item.imageSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageSrc}
                            alt={item.title}
                            className="h-9 w-9 rounded-lg border border-slate-200 object-cover"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">{item.title}</p>
                          <p className="text-[10px] text-slate-400">
                            {item.minSellPrice != null ? `Min ৳${item.minSellPrice}` : ""}
                            {item.maxSellPrice != null ? ` · Max ৳${item.maxSellPrice}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-600">
                      {formatTaka(item.dropshipPrice)}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        defaultValue={item.sellingPrice}
                        min={item.minSellPrice ?? item.dropshipPrice}
                        max={item.maxSellPrice ?? undefined}
                        disabled={busyId === item.id}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isInteger(val) && val !== item.sellingPrice) {
                            void handleQuickPatch(item, { sellingPrice: val });
                          }
                        }}
                        className="w-24 rounded-lg border border-slate-300 px-2 py-1 font-bold text-slate-900 tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                      +{formatTaka(item.estimatedProfit)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold",
                          item.upstreamAvailable
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700",
                        )}
                      >
                        {!item.upstreamAvailable
                          ? tx("Paused Upstream")
                          : item.stockQuantity == null
                            ? tx("In Stock")
                            : `${item.stockQuantity} ${tx("left")}`}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={item.isFeatured}
                        disabled={busyId === item.id}
                        onChange={(e) =>
                          void handleQuickPatch(item, { isFeatured: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={item.isActive}
                        disabled={busyId === item.id}
                        onChange={(e) =>
                          void handleQuickPatch(item, { isActive: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleRemove(item.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title={tx("Remove from storefront")}
                      >
                        <MaterialIcon name="delete" className="text-[17px]" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Import from Catalog Modal */}
      {importOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setImportOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{tx("Import from Wholesale Catalog")}</h3>
                <p className="text-xs text-slate-500">
                  {tx("Select products and set your selling price (validated against wholesale & min/max limits).")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {loadingCatalog ? (
                <p className="py-10 text-center text-xs text-slate-400">{tx("Loading catalog...")}</p>
              ) : (
                catalog.map((p) => {
                  const chosen = selectedMap[p.id];
                  const val = chosen
                    ? validateSellingPrice({
                        sellingPrice: chosen.sellingPrice,
                        wholesalePrice: p.dropshipPrice,
                        minSellPrice: p.minSellPrice,
                        maxSellPrice: p.maxSellPrice,
                      })
                    : null;
                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "rounded-xl border p-3 transition",
                        chosen ? "border-indigo-300 bg-indigo-50/40" : "border-slate-200 bg-white",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={Boolean(chosen)}
                          onChange={() => toggleCatalogItem(p)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        {p.imageSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.imageSrc}
                            alt={p.title}
                            className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900">{p.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {tx("Wholesale:")} {formatTaka(p.dropshipPrice)} {tx("· Suggested:")}{" "}
                            {formatTaka(p.suggestedRetailPrice)}
                          </p>
                        </div>
                      </div>

                      {chosen ? (
                        <div className="mt-3 grid gap-2.5 pl-7 sm:grid-cols-3">
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              {tx("Your Selling Price *")}
                            </label>
                            <input
                              type="number"
                              value={chosen.sellingPrice}
                              onChange={(e) =>
                                setSelectedMap((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...prev[p.id],
                                    sellingPrice: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              {tx("Compare-at Price (Optional)")}
                            </label>
                            <input
                              type="number"
                              value={chosen.compareAtPrice}
                              onChange={(e) =>
                                setSelectedMap((prev) => ({
                                  ...prev,
                                  [p.id]: { ...prev[p.id], compareAtPrice: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                              placeholder={tx("Strikethrough")}
                            />
                          </div>
                          <div className="flex flex-col justify-end">
                            {val && !val.valid ? (
                              <span className="text-[11px] font-semibold text-rose-600">
                                {val.error}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-emerald-700">
                                {tx("Net Profit: +")}{formatTaka(chosen.sellingPrice - p.dropshipPrice)}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5">
              <span className="text-xs font-semibold text-slate-600">
                {Object.keys(selectedMap).length} {tx("selected")}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  {tx("Cancel")}
                </button>
                <button
                  type="button"
                  disabled={importing || Object.keys(selectedMap).length === 0}
                  onClick={() => void handleImportSubmit()}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {importing ? tx("Importing...") : tx("Import Selected")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SeoTrackingTab({
  store,
  onStoreSaved,
  onToast,
  onError,
}: {
  store: DropshipperStore;
  onStoreSaved: (next: DropshipperStore) => void;
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { tx } = useI18n();
  const [seoTitle, setSeoTitle] = useState(store.seoTitle);
  const [seoDescription, setSeoDescription] = useState(store.seoDescription);
  const [seoOgImageUrl, setSeoOgImageUrl] = useState<string | null>(store.seoOgImageUrl);
  const [googleVerif, setGoogleVerif] = useState(store.googleSiteVerification ?? "");
  const [bingVerif, setBingVerif] = useState(store.bingSiteVerification ?? "");

  const [metaPixelId, setMetaPixelId] = useState(store.metaPixelId ?? "");
  const [metaCapiToken, setMetaCapiToken] = useState("");
  const [metaTestCode, setMetaTestCode] = useState(store.metaTestEventCode ?? "");
  const [gtmId, setGtmId] = useState(store.gtmId ?? "");
  const [ga4Id, setGa4Id] = useState(store.ga4MeasurementId ?? "");
  const [tiktokId, setTiktokId] = useState(store.tiktokPixelId ?? "");

  const [saving, setSaving] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);

  const metaErr =
    metaPixelId.trim() && !TRACKING_REGEX.metaPixelId.test(metaPixelId.trim())
      ? "Must be 10–20 digits (e.g. 1149497531150111)"
      : "";
  const gtmErr =
    gtmId.trim() && !TRACKING_REGEX.gtmId.test(gtmId.trim())
      ? "Format: GTM-XXXXXXX"
      : "";
  const ga4Err =
    ga4Id.trim() && !TRACKING_REGEX.ga4MeasurementId.test(ga4Id.trim())
      ? "Format: G-XXXXXXXXXX"
      : "";
  const tiktokErr =
    tiktokId.trim() && !TRACKING_REGEX.tiktokPixelId.test(tiktokId.trim())
      ? "8–32 uppercase letters/digits"
      : "";

  const hasValidationErr = Boolean(metaErr || gtmErr || ga4Err || tiktokErr);

  async function handleOgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingOg(true);
    try {
      const res = await uploadStoreMedia(file, "og_image");
      setSeoOgImageUrl(res.url);
    } catch (err) {
      onError(err instanceof Error ? err.message : "OG image upload failed.");
    } finally {
      setUploadingOg(false);
    }
  }

  async function handleSaveSeo(e: React.FormEvent) {
    e.preventDefault();
    if (hasValidationErr) return;
    setSaving(true);
    onError("");
    try {
      const updated = await updateMyStoreSeoTracking({
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
        seoOgImageUrl,
        googleSiteVerification: googleVerif.trim() || null,
        bingSiteVerification: bingVerif.trim() || null,
        metaPixelId: metaPixelId.trim() || null,
        ...(metaCapiToken.trim() ? { metaCapiToken: metaCapiToken.trim() } : {}),
        metaTestEventCode: metaTestCode.trim() || null,
        gtmId: gtmId.trim() || null,
        ga4MeasurementId: ga4Id.trim() || null,
        tiktokPixelId: tiktokId.trim() || null,
      });
      onStoreSaved(updated);
      setMetaCapiToken("");
      onToast("SEO & Analytics Tracking settings saved.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save SEO & tracking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSaveSeo} className="space-y-5">
      {/* SEO Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{tx("Search Engine Optimization (SEO)")}</h2>
          <p className="text-xs text-slate-500">
            {tx("Controls how your storefront appears on Google, Facebook, and WhatsApp shares.")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <div className="mb-1 flex justify-between text-xs">
              <label className="font-semibold text-slate-700">{tx("Meta Site Title")}</label>
              <span className="text-slate-400">{seoTitle.length}/120</span>
            </div>
            <input
              type="text"
              maxLength={120}
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <div className="mb-1 flex justify-between text-xs">
              <label className="font-semibold text-slate-700">{tx("Meta Description")}</label>
              <span className="text-slate-400">{seoDescription.length}/320</span>
            </div>
            <textarea
              rows={2}
              maxLength={320}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Social Share OG Image (1200×630)")}
            </label>
            <input
              type="file"
              accept="image/*"
              disabled={uploadingOg}
              onChange={(e) => void handleOgUpload(e)}
              className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
            />
            {seoOgImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl(seoOgImageUrl)}
                alt={tx("OG Preview")}
                className="mt-2 h-24 rounded-lg border border-slate-200 object-cover"
              />
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Google Search Console Verification")}
            </label>
            <input
              type="text"
              value={googleVerif}
              onChange={(e) => setGoogleVerif(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("Verification content code only")}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Bing Webmaster Verification")}
            </label>
            <input
              type="text"
              value={bingVerif}
              onChange={(e) => setBingVerif(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("Verification content code only")}
            />
          </div>
        </div>
      </section>

      {/* Marketing & Analytics Tracking Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{tx("Marketing & Analytics Tracking")}</h2>
          <p className="text-xs text-slate-500">
            {tx("Enter only IDs — scripts are safely injected by the platform (raw HTML is blocked).")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Meta Pixel ID")}
            </label>
            <input
              type="text"
              value={metaPixelId}
              onChange={(e) => setMetaPixelId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("e.g. 1149497531150111")}
            />
            {metaErr ? <p className="mt-1 text-[11px] font-semibold text-rose-600">{metaErr}</p> : null}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-700">
                {tx("Meta Conversions API (CAPI) Token")}
              </label>
              {store.hasMetaCapiToken ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  {tx("Configured ✓")}
                </span>
              ) : null}
            </div>
            <input
              type="password"
              value={metaCapiToken}
              onChange={(e) => setMetaCapiToken(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={
                store.hasMetaCapiToken ? "Enter new token to replace" : "EAAG... access token"
              }
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Meta Test Event Code (Optional)")}
            </label>
            <input
              type="text"
              value={metaTestCode}
              onChange={(e) => setMetaTestCode(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("e.g. TEST12345")}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Google Tag Manager ID")}
            </label>
            <input
              type="text"
              value={gtmId}
              onChange={(e) => setGtmId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("GTM-XXXXXXX")}
            />
            {gtmErr ? <p className="mt-1 text-[11px] font-semibold text-rose-600">{gtmErr}</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Google Analytics 4 Measurement ID")}
            </label>
            <input
              type="text"
              value={ga4Id}
              onChange={(e) => setGa4Id(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("G-XXXXXXXXXX")}
            />
            {ga4Err ? <p className="mt-1 text-[11px] font-semibold text-rose-600">{ga4Err}</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("TikTok Pixel ID")}
            </label>
            <input
              type="text"
              value={tiktokId}
              onChange={(e) => setTiktokId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              placeholder={tx("e.g. C9ABCD1234EFGH")}
            />
            {tiktokErr ? (
              <p className="mt-1 text-[11px] font-semibold text-rose-600">{tiktokErr}</p>
            ) : null}
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || hasValidationErr}
          className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? tx("Saving SEO & Tracking...") : tx("Save SEO & Tracking")}
        </button>
      </div>
    </form>
  );
}
