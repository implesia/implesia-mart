/**
 * Pure state derivation helpers for Storefront Studio and partner portal links.
 * Keeps the status badge strictly bound to the saved server state (never local edits).
 */

export type StorefrontStatusSummary = {
  badge: "live" | "draft";
  storeHref: string | null;
  isPreview: boolean;
};

export function deriveStorefrontStatus(saved: {
  slug: string | null;
  isPublished: boolean;
}): StorefrontStatusSummary {
  const cleanSlug = saved.slug?.trim().toLowerCase() || null;
  if (!cleanSlug) {
    return { badge: "draft", storeHref: null, isPreview: true };
  }
  if (saved.isPublished) {
    return { badge: "live", storeHref: `/s/${cleanSlug}`, isPreview: false };
  }
  return { badge: "draft", storeHref: `/preview/store/${cleanSlug}`, isPreview: true };
}
