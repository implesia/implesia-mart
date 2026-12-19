"use client";

import { StorefrontSuiteBar } from "./_components/storefront-suite-bar";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { deriveStorefrontStatus } from "@/lib/dropshipper-storefront/studio-state";
import { useI18n } from "@/lib/i18n/provider";
import { DropshipperApiError } from "@/lib/mart-api/dropshipper";
import {
  getMyStore,
  listStoreProducts,
  publishMyStore,
  unpublishMyStore,
  updateMyStore,
  validateStoreSlug,
  type DropshipperStore,
  type DropshipperStoreProduct,
} from "@/lib/mart-api/dropshipper-store";
import { SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { BrandHeroTab, HomepageSectionsTab } from "./_components/brand-sections-tabs";
import { SeoTrackingTab, StoreProductsTab } from "./_components/products-seo-tabs";
import { TemplatesTab, ThemeColorsTab } from "./_components/templates-theme-tabs";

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
  const { locale, tx, errorText } = useI18n();
  const { setStoreState } = useDropshipperPortal();
  const [activeTab, setActiveTab] = useState<StudioTab>("templates");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"publish" | "unpublish" | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [savedStore, setSavedStore] = useState<DropshipperStore | null>(null);
  const [draft, setDraft] = useState<DropshipperStore | null>(null);
  const [products, setProducts] = useState<DropshipperStoreProduct[]>([]);

  async function refreshStoreFromServer() {
    const storeData = await getMyStore();
    setSavedStore(storeData);
    setDraft(storeData);
    setStoreState(storeData.slug, storeData.isPublished, storeData.publishedAt);
  }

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
        setStoreState(storeData.slug, storeData.isPublished, storeData.publishedAt);
      } catch (err) {
        if (active) {
          const msg =
            err instanceof DropshipperApiError && err.code
              ? errorText(err.code, err.message)
              : err instanceof Error
                ? err.message
                : tx("Failed to load storefront.");
          setError(msg);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [errorText, setStoreState, tx]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }

  const isDirty =
    savedStore !== null &&
    draft !== null &&
    JSON.stringify({
      slug: savedStore.slug,
      templateId: savedStore.templateId,
      themeConfig: savedStore.themeConfig,
      brandConfig: savedStore.brandConfig,
      heroConfig: savedStore.heroConfig,
      sectionsConfig: savedStore.sectionsConfig,
    }) !==
      JSON.stringify({
        slug: draft.slug,
        templateId: draft.templateId,
        themeConfig: draft.themeConfig,
        brandConfig: draft.brandConfig,
        heroConfig: draft.heroConfig,
        sectionsConfig: draft.sectionsConfig,
      });

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  async function saveDraftEdits(): Promise<DropshipperStore | null> {
    if (!draft) return null;
    const slugCheck = validateStoreSlug(draft.slug);
    if (slugCheck === "reserved") {
      setError(tx("This slug is reserved and cannot be used."));
      return null;
    }
    if (slugCheck === "invalid") {
      setError(tx("Use 3–80 lowercase letters (a–z), numbers (0–9), or hyphens."));
      return null;
    }
    const updated = await updateMyStore({
      slug: draft.slug.trim().toLowerCase(),
      templateId: draft.templateId,
      themeConfig: draft.themeConfig,
      brandConfig: draft.brandConfig,
      heroConfig: draft.heroConfig,
      sectionsConfig: draft.sectionsConfig,
    });
    setSavedStore(updated);
    setDraft(updated);
    setStoreState(updated.slug, updated.isPublished, updated.publishedAt);
    return updated;
  }

  async function handleSaveStudio() {
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const updated = await saveDraftEdits();
      if (updated) {
        showToast(tx("Storefront changes saved!"));
      }
    } catch (err) {
      const msg =
        err instanceof DropshipperApiError && err.code
          ? errorText(err.code, err.message)
          : err instanceof Error
            ? err.message
            : tx("Failed to save storefront.");
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmPublish() {
    if (!draft) return;
    setPublishing(true);
    setError("");
    try {
      if (isDirty) {
        const saved = await saveDraftEdits();
        if (!saved) {
          setConfirmMode(null);
          return;
        }
      }
      const published = await publishMyStore();
      setSavedStore(published);
      setDraft(published);
      setStoreState(published.slug, published.isPublished, published.publishedAt);
      setConfirmMode(null);
      showToast(tx("Your store is now live!"));
    } catch (err) {
      setConfirmMode(null);
      const msg =
        err instanceof DropshipperApiError && err.code
          ? errorText(err.code, err.message)
          : err instanceof Error
            ? err.message
            : tx("Could not publish storefront.");
      setError(msg);
      try {
        await refreshStoreFromServer();
      } catch {
        /* ignore refresh error */
      }
    } finally {
      setPublishing(false);
    }
  }

  async function handleConfirmUnpublish() {
    setPublishing(true);
    setError("");
    try {
      const unpublished = await unpublishMyStore();
      setSavedStore(unpublished);
      setDraft(unpublished);
      setStoreState(unpublished.slug, unpublished.isPublished, unpublished.publishedAt);
      setConfirmMode(null);
      showToast(tx("Storefront moved back to Draft. Public URL is now private (404)."));
    } catch (err) {
      setConfirmMode(null);
      const msg =
        err instanceof DropshipperApiError && err.code
          ? errorText(err.code, err.message)
          : err instanceof Error
            ? err.message
            : tx("Could not unpublish storefront.");
      setError(msg);
    } finally {
      setPublishing(false);
    }
  }

  if (loading || !draft || !savedStore) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        {error || tx("Loading Storefront Builder Studio...")}
      </div>
    );
  }

  const origin = SITE_URL.replace(/\/+$/, "");
  const publicUrl = `${origin}/s/${savedStore.slug}`;
  const statusInfo = deriveStorefrontStatus({
    slug: savedStore.slug,
    isPublished: savedStore.isPublished,
  });
  const readiness = savedStore.publishReadiness;
  const partnerStatus = readiness?.partnerStatus ?? "approved";
  const isSuspendedOrUnapproved = partnerStatus !== "approved";
  const blockers = readiness?.blockers ?? [];

  function copyLink() {
    void navigator.clipboard.writeText(publicUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  }

  return (
    <div className="space-y-5">
      <StorefrontSuiteBar />
      {/* Sticky Top Action Bar — Status Badge ALWAYS reflects saved server state */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Saved Server Status Badge */}
          <span
            data-testid="studio-server-status"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold",
              statusInfo.badge === "live"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800",
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                statusInfo.badge === "live" ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
            {statusInfo.badge === "live" ? tx("Live") : tx("Draft")}
          </span>

          {savedStore.isPublished && savedStore.publishedAt ? (
            <span className="hidden text-[11px] text-slate-500 xl:inline">
              {tx("Published:")} {formatDhakaDateTime(savedStore.publishedAt)}
            </span>
          ) : null}

          {/* Store URL Pill & Open / Draft Preview Link */}
          <div className="flex items-center gap-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 py-1.5 text-xs">
            <span className="max-w-[180px] truncate font-mono font-semibold text-indigo-800 sm:max-w-xs">
              {publicUrl}
            </span>
            {savedStore.isPublished ? (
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
            ) : null}
            {statusInfo.storeHref ? (
              <a
                href={statusInfo.storeHref}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-lg px-2.5 py-0.5 text-[11px] font-bold text-white",
                  statusInfo.isPreview
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-indigo-600 hover:bg-indigo-700",
                )}
              >
                {statusInfo.isPreview ? tx("Preview (draft)") : tx("Open")}
                <MaterialIcon name="open_in_new" className="text-[12px]" />
              </a>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!isDirty || saving || isSuspendedOrUnapproved}
            onClick={() => void handleSaveStudio()}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shadow-xs transition",
              isDirty && !isSuspendedOrUnapproved
                ? "bg-slate-900 text-white hover:bg-slate-800"
                : "cursor-not-allowed bg-slate-100 text-slate-400",
            )}
          >
            <MaterialIcon name="save" className="text-[15px]" />
            {saving ? tx("Saving...") : isDirty ? tx("Save Changes") : tx("Saved")}
          </button>

          {savedStore.isPublished ? (
            <button
              type="button"
              disabled={publishing}
              onClick={() => setConfirmMode("unpublish")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <MaterialIcon name="unpublished" className="text-[15px]" />
              {tx("Unpublish")}
            </button>
          ) : (
            <button
              type="button"
              disabled={publishing || isSuspendedOrUnapproved}
              onClick={() => setConfirmMode("publish")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MaterialIcon name="rocket_launch" className="text-[15px]" />
              {tx("Go live")}
            </button>
          )}
        </div>
      </div>

      {/* Suspended / Unapproved Explanation */}
      {isSuspendedOrUnapproved ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <p className="font-bold">
            {partnerStatus === "suspended"
              ? tx("Your partner account is suspended")
              : tx("Your partner account is not approved yet")}
          </p>
          <p className="mt-0.5 text-xs text-rose-700">
            {tx("While your account is not approved, your public storefront URL stays hidden (404) for customers and cannot go live.")}
          </p>
        </div>
      ) : null}

      {/* Unsaved Changes Warning Banner */}
      {isDirty ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          <span className="inline-flex items-center gap-1.5">
            <MaterialIcon name="edit_note" className="text-[16px] text-amber-700" />
            {tx("You have unsaved changes. Press Save Changes to apply them.")}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveStudio()}
            className="rounded-lg bg-amber-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-800"
          >
            {saving ? tx("Saving...") : tx("Save Changes")}
          </button>
        </div>
      ) : null}

      {/* Draft Readiness Checklist */}
      {!savedStore.isPublished && blockers.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs">
          <p className="font-bold text-slate-800">
            {tx("Before your store can go live:")}
          </p>
          <ul className="mt-1.5 space-y-1 text-slate-600">
            {blockers.map((b) => (
              <li key={b.code} className="flex items-start gap-1.5">
                <MaterialIcon name="error" className="mt-0.5 shrink-0 text-[15px] text-amber-600" />
                <span>{locale === "bn" ? b.messageBn : b.message}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700"
        >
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
            publishedTemplateId={savedStore?.isPublished ? savedStore.templateId : null}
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
            onProductsChange={(next) => {
              setProducts(next);
              void refreshStoreFromServer();
            }}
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

      {/* Confirm Publish / Unpublish Modal */}
      {confirmMode ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              {confirmMode === "publish"
                ? tx("Make your storefront live?")
                : tx("Move storefront back to Draft?")}
            </h2>
            {confirmMode === "publish" ? (
              <div className="space-y-2.5 text-sm text-slate-600">
                <p>
                  {tx("Your storefront will be publicly accessible at")}{" "}
                  <span className="font-mono font-semibold text-indigo-700">
                    /s/{(isDirty ? draft.slug : savedStore.slug).trim().toLowerCase()}
                  </span>
                  .
                </p>
                {isDirty ? (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {tx("Your unsaved changes will be saved automatically before going live.")}
                  </p>
                ) : null}
                {blockers.length > 0 && !isDirty ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    <p className="font-semibold">{tx("Please resolve these items first:")}</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {blockers.map((b) => (
                        <li key={b.code}>{locale === "bn" ? b.messageBn : b.message}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                {tx("Visitors opening your public URL will see Not Found (404) until you publish again. You can still inspect your store via Preview (draft).")}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setConfirmMode(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Cancel")}
              </button>
              {confirmMode === "publish" ? (
                <button
                  type="button"
                  disabled={publishing || (blockers.length > 0 && !isDirty)}
                  onClick={() => void handleConfirmPublish()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {publishing ? tx("Publishing...") : tx("Confirm & Go live")}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleConfirmUnpublish()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {publishing ? tx("Updating...") : tx("Confirm Unpublish")}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
