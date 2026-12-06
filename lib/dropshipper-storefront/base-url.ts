/**
 * Single source of truth for partner storefront base URLs.
 * Every generated store link (share, tracking, invoice QR, sitemap) uses this helper
 * so custom domains can be swapped in seamlessly in Phase 14.
 */

export function buildStoreBaseUrl(
  storeSlug: string,
  options?: { origin?: string; customDomain?: string | null },
): string {
  const custom = options?.customDomain?.trim();
  if (custom) {
    const clean = custom.replace(/\/+$/, "");
    return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  }
  const fallbackOrigin =
    options?.origin?.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "https://implesiamart.com");
  const cleanOrigin = fallbackOrigin.replace(/\/+$/, "");
  return `${cleanOrigin}/s/${encodeURIComponent(storeSlug.trim())}`;
}
