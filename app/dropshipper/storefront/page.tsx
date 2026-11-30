"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getMyStore,
  listStoreProducts,
  updateMyStore,
  type DropshipperStore,
  type DropshipperStoreProduct,
} from "@/lib/mart-api/dropshipper-store";
import { SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

import { BrandHeroTab, HomepageSectionsTab } from "./_components/brand-sections-tabs";
import { SeoTrackingTab, StoreProductsTab } from "./_components/products-seo-tabs";
import { TemplatesTab, ThemeColorsTab } from "./_components/templates-theme-tabs";
import { useI18n } from "@/lib/i18n/provider";

type StudioTab = "templates" | "theme" | "brand" | "sections" | "products" | "seo";

const STUDIO_TABS: { id: StudioTab; label: string; icon: string }[] = [
  { id: "templates", label: "Templates", icon: "dashboard_customize" },
  { id: "theme", label: "Theme & Colors", icon: "palette" },
  { id: "brand", label: "Brand & Hero", icon: "storefront" },
  { id: "sections", label: "Homepage Sections", icon: "view_agenda" },
  { id: "products", label: "My Store Products", icon: "inventory_2" },
  { id: "seo", label: "SEO & Tracking", icon: "query_stats" },
];

export default function DropshipperStorefrontStudioPage() {
  const { tx } = useI18n();
  const [activeTab, setActiveTab] = useState<StudioTab>("templates");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [savedStore, setSavedStore] = useState<DropshipperStore | null>(null);
  const [draft, setDraft] = useState<DropshipperStore | null>(null);
  const [products, setProducts] = useState<DropshipperStoreProduct[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [storeData, prodData] = await Promise.all([
          getMyStore(),
          listStoreProducts(),
        ]);
        if (!active) return;
        setSavedStore(storeData);
        setDraft(storeData);
        setProducts(prodData.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load storefront.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  const isDirty =
    savedStore !== null &&
    draft !== null &&
    JSON.stringify({
      slug: savedStore.slug,
      isPublished: savedStore.isPublished,
      templateId: savedStore.templateId,
      themeConfig: savedStore.themeConfig,
      brandConfig: savedStore.brandConfig,
      heroConfig: savedStore.heroConfig,
      sectionsConfig: savedStore.sectionsConfig,
    }) !==
      JSON.stringify({
        slug: draft.slug,
        isPublished: draft.isPublished,
        templateId: draft.templateId,
        themeConfig: draft.themeConfig,
        brandConfig: draft.brandConfig,
        heroConfig: draft.heroConfig,
        sectionsConfig: draft.sectionsConfig,
      });

  async function handleSaveStudio() {
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateMyStore({
        slug: draft.slug,
        isPublished: draft.isPublished,
        templateId: draft.templateId,
        themeConfig: draft.themeConfig,
        brandConfig: draft.brandConfig,
        heroConfig: draft.heroConfig,
        sectionsConfig: draft.sectionsConfig,
      });
      setSavedStore(updated);
      setDraft(updated);
      showToast("Storefront changes saved!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save storefront.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !draft || !savedStore) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        {tx("Loading Storefront Builder Studio...")}
      </div>
    );
  }

  const origin = SITE_URL.replace(/\/+$/, "");
  const liveUrl = `${origin}/s/${savedStore.slug}`;

  function copyLink() {
    void navigator.clipboard.writeText(liveUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  }

  return (
    <div className="space-y-5">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          {/* Draft / Published Switch */}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <input
              type="checkbox"
              checked={draft.isPublished}
              onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span
              className={cn(
                "text-xs font-bold",
                draft.isPublished ? "text-emerald-700" : "text-slate-600",
              )}
            >
              {draft.isPublished ? tx("Published Live") : tx("Draft")}
            </span>
          </label>

          {/* Live Store URL Pill */}
          <div className="flex items-center gap-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 py-1.5 text-xs">
            <span className="max-w-[200px] truncate font-mono font-semibold text-indigo-800 sm:max-w-xs">
              {liveUrl}
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="rounded p-1 text-indigo-600 hover:bg-indigo-100"
              title={tx("Copy Store Link")}
            >
              <MaterialIcon
                name={copiedUrl ? "check" : "content_copy"}
                className="text-[14px]"
              />
            </button>
            <a
              href={`/s/${savedStore.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 rounded-lg bg-indigo-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-indigo-700"
            >
              {tx("Open")}
              <MaterialIcon name="open_in_new" className="text-[12px]" />
            </a>
          </div>
        </div>

        <button
          type="button"
          disabled={!isDirty || saving}
          onClick={() => void handleSaveStudio()}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-xs transition",
            isDirty
              ? "bg-slate-900 text-white hover:bg-slate-800"
              : "bg-slate-100 text-slate-400 cursor-not-allowed",
          )}
        >
          <MaterialIcon name="save" className="text-[15px]" />
          {saving ? tx("Saving...") : isDirty ? tx("Save Changes") : tx("Saved")}
        </button>
      </div>

      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {STUDIO_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
              activeTab === t.id
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <MaterialIcon name={t.icon} className="text-[16px]" />
            {tx(t.label)}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === "templates" ? (
          <TemplatesTab
            selected={draft.templateId}
            onSelect={(templateId) => setDraft({ ...draft, templateId })}
          />
        ) : activeTab === "theme" ? (
          <ThemeColorsTab
            theme={draft.themeConfig}
            shopName={draft.brandConfig.shopName}
            onChange={(themeConfig) => setDraft({ ...draft, themeConfig })}
          />
        ) : activeTab === "brand" ? (
          <BrandHeroTab
            slug={draft.slug}
            onSlugChange={(slug) => setDraft({ ...draft, slug })}
            brand={draft.brandConfig}
            onBrandChange={(brandConfig) => setDraft({ ...draft, brandConfig })}
            hero={draft.heroConfig}
            onHeroChange={(heroConfig) => setDraft({ ...draft, heroConfig })}
            onError={setError}
          />
        ) : activeTab === "sections" ? (
          <HomepageSectionsTab
            sections={draft.sectionsConfig}
            onChange={(sectionsConfig) => setDraft({ ...draft, sectionsConfig })}
          />
        ) : activeTab === "products" ? (
          <StoreProductsTab
            products={products}
            onProductsChange={setProducts}
            onToast={showToast}
            onError={setError}
          />
        ) : (
          <SeoTrackingTab
            store={savedStore}
            onStoreSaved={(updated) => {
              setSavedStore(updated);
              setDraft((prev) =>
                prev
                  ? {
                      ...prev,
                      seoTitle: updated.seoTitle,
                      seoDescription: updated.seoDescription,
                      seoOgImageUrl: updated.seoOgImageUrl,
                      googleSiteVerification: updated.googleSiteVerification,
                      bingSiteVerification: updated.bingSiteVerification,
                      metaPixelId: updated.metaPixelId,
                      hasMetaCapiToken: updated.hasMetaCapiToken,
                      metaTestEventCode: updated.metaTestEventCode,
                      gtmId: updated.gtmId,
                      ga4MeasurementId: updated.ga4MeasurementId,
                      tiktokPixelId: updated.tiktokPixelId,
                    }
                  : updated,
              );
            }}
            onToast={showToast}
            onError={setError}
          />
        )}
      </div>
    </div>
  );
}
