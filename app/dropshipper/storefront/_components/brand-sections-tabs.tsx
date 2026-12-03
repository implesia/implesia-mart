"use client";

import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  uploadStoreMedia,
  validateStoreSlug,
  type StoreBrandConfig,
  type StoreHeroConfig,
  type StoreSectionConfig,
} from "@/lib/mart-api/dropshipper-store";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { useI18n } from "@/lib/i18n/provider";

export function BrandHeroTab({
  slug,
  onSlugChange,
  brand,
  onBrandChange,
  hero,
  onHeroChange,
  onError,
}: {
  slug: string;
  onSlugChange: (next: string) => void;
  brand: StoreBrandConfig;
  onBrandChange: (next: StoreBrandConfig) => void;
  hero: StoreHeroConfig;
  onHeroChange: (next: StoreHeroConfig) => void;
  onError: (msg: string) => void;
}) {
  const { tx } = useI18n();
  const [uploading, setUploading] = useState<string | null>(null);

  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "hero_banner" | "mobile_banner" | "logo" | "favicon",
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(field);
    onError("");
    try {
      const res = await uploadStoreMedia(file, field);
      if (field === "logo") onBrandChange({ ...brand, logoUrl: res.url });
      else if (field === "favicon") onBrandChange({ ...brand, faviconUrl: res.url });
      else if (field === "hero_banner") onHeroChange({ ...hero, bannerImageUrl: res.url });
      else onHeroChange({ ...hero, mobileBannerUrl: res.url });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Brand Identity */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{tx("Brand Identity &amp; Store URL")}</h2>
          <p className="text-xs text-slate-500">
            {tx("Configure your public storefront URL, announcement bar, logo, and social links.")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Shop Name")}</label>
            <input
              type="text"
              value={brand.shopName}
              onChange={(e) => onBrandChange({ ...brand, shopName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Store Slug (Public URL)")}
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => onSlugChange(e.target.value.toLowerCase())}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            {(() => {
              const check = validateStoreSlug(slug);
              if (check === "reserved") {
                return (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {tx("This slug is reserved and cannot be used.")}
                  </p>
                );
              }
              if (check === "invalid") {
                return (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {tx("Use 3–80 lowercase letters (a–z), numbers (0–9), or hyphens.")}
                  </p>
                );
              }
              return (
                <p className="mt-1 text-[11px] text-slate-500">
                  {tx("Store URL:")}{" "}
                  <span className="font-mono text-indigo-600">/s/{slug || "your-shop"}</span> ·{" "}
                  {tx("Old slugs automatically redirect (301).")}
                </p>
              );
            })()}
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Tagline")}</label>
            <input
              type="text"
              value={brand.tagline}
              onChange={(e) => onBrandChange({ ...brand, tagline: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder={tx("e.g. Authentic Fashion Delivered Across Bangladesh")}
            />
          </div>

          <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-bold text-slate-800">{tx("Top Announcement Bar")}</span>
              <input
                type="checkbox"
                checked={brand.announcementEnabled}
                onChange={(e) =>
                  onBrandChange({ ...brand, announcementEnabled: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
            </label>
            <input
              type="text"
              value={brand.announcementText}
              onChange={(e) => onBrandChange({ ...brand, announcementText: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              placeholder={tx("e.g. Free delivery on orders over ৳2,000!")}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Store Logo")}</label>
            <div className="flex items-center gap-2.5">
              {brand.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mediaUrl(brand.logoUrl)}
                  alt={tx("Logo")}
                  className="h-10 w-10 rounded-lg border border-slate-200 object-contain"
                />
              ) : null}
              <input
                type="file"
                accept="image/*"
                disabled={uploading === "logo"}
                onChange={(e) => void handleUpload(e, "logo")}
                className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Favicon")}</label>
            <div className="flex items-center gap-2.5">
              {brand.faviconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mediaUrl(brand.faviconUrl)}
                  alt={tx("Favicon")}
                  className="h-8 w-8 rounded border border-slate-200 object-contain"
                />
              ) : null}
              <input
                type="file"
                accept="image/*"
                disabled={uploading === "favicon"}
                onChange={(e) => void handleUpload(e, "favicon")}
                className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Phone")}</label>
            <input
              type="tel"
              value={brand.phone}
              onChange={(e) => onBrandChange({ ...brand, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("WhatsApp")}</label>
            <input
              type="tel"
              value={brand.whatsapp}
              onChange={(e) => onBrandChange({ ...brand, whatsapp: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Facebook URL")}</label>
            <input
              type="url"
              value={brand.facebookUrl}
              onChange={(e) => onBrandChange({ ...brand, facebookUrl: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Instagram URL")}</label>
            <input
              type="url"
              value={brand.instagramUrl}
              onChange={(e) => onBrandChange({ ...brand, instagramUrl: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Hero Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{tx("Hero Banner")}</h2>
          <p className="text-xs text-slate-500">
            {tx("Headline, call-to-action button, and desktop/mobile hero banners.")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Hero Title")}</label>
            <input
              type="text"
              value={hero.title}
              onChange={(e) => onHeroChange({ ...hero, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Hero Subtitle")}</label>
            <textarea
              rows={2}
              value={hero.subtitle}
              onChange={(e) => onHeroChange({ ...hero, subtitle: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("CTA Button Text")}
            </label>
            <input
              type="text"
              value={hero.ctaText}
              onChange={(e) => onHeroChange({ ...hero, ctaText: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("CTA Link")}</label>
            <input
              type="text"
              value={hero.ctaHref}
              onChange={(e) => onHeroChange({ ...hero, ctaHref: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Desktop Hero Banner")}
            </label>
            <input
              type="file"
              accept="image/*"
              disabled={uploading === "hero_banner"}
              onChange={(e) => void handleUpload(e, "hero_banner")}
              className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
            />
            {hero.bannerImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl(hero.bannerImageUrl)}
                alt={tx("Hero Banner")}
                className="mt-2 h-24 w-full rounded-lg border border-slate-200 object-cover"
              />
            ) : null}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Mobile Hero Banner")}
            </label>
            <input
              type="file"
              accept="image/*"
              disabled={uploading === "mobile_banner"}
              onChange={(e) => void handleUpload(e, "mobile_banner")}
              className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700"
            />
            {hero.mobileBannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl(hero.mobileBannerUrl)}
                alt={tx("Mobile Banner")}
                className="mt-2 h-24 w-full rounded-lg border border-slate-200 object-cover"
              />
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

const SECTION_LABELS: Record<StoreSectionConfig["type"], string> = {
  hero: "Hero Banner",
  trust_badges: "Trust Badges",
  featured_products: "Featured Products",
  categories: "Shop by Category",
  all_products: "All Products Grid",
  promo_banner: "Promo Banner",
  reviews: "Customer Reviews",
};

export function HomepageSectionsTab({
  sections,
  onChange,
}: {
  sections: StoreSectionConfig[];
  onChange: (next: StoreSectionConfig[]) => void;
}) {
  const { tx } = useI18n();
  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy.map((s, idx) => ({ ...s, order: idx })));
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900">{tx("Homepage Sections")}</h2>
        <p className="text-xs text-slate-500">
          {tx("Toggle visibility, reorder sections, and customize headings on your storefront homepage.")}
        </p>
      </div>

      <div className="space-y-2.5">
        {sections.map((section, idx) => (
          <div
            key={section.id}
            className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2">
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                  title={tx("Move up")}
                >
                  <MaterialIcon name="keyboard_arrow_up" className="text-[18px]" />
                </button>
                <button
                  type="button"
                  disabled={idx === sections.length - 1}
                  onClick={() => move(idx, 1)}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                  title={tx("Move down")}
                >
                  <MaterialIcon name="keyboard_arrow_down" className="text-[18px]" />
                </button>
              </div>
              <input
                type="checkbox"
                checked={section.enabled}
                onChange={(e) =>
                  onChange(
                    sections.map((s, i) =>
                      i === idx ? { ...s, enabled: e.target.checked } : s,
                    ),
                  )
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span className="w-36 text-xs font-bold text-slate-800">
                {SECTION_LABELS[section.type] ?? section.type}
              </span>
            </div>

            <div className="grid flex-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={section.title}
                onChange={(e) =>
                  onChange(
                    sections.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)),
                  )
                }
                placeholder={tx("Section title")}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={section.subtitle}
                onChange={(e) =>
                  onChange(
                    sections.map((s, i) =>
                      i === idx ? { ...s, subtitle: e.target.value } : s,
                    ),
                  )
                }
                placeholder={tx("Subtitle (optional)")}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
