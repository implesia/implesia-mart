/**
 * Dropshipper Marketing Kit per Product client helpers & API calls (Phase 4 / F2).
 * Uses same-origin BFF `/api/dropshipper/marketing-kit/*` for partner endpoints
 * and public `/api/v1/public/stores/{slug}/marketing-visit` for storefront visit beacon.
 */

import { API_BASE_URL } from "@/lib/mart-api/media-url";

export type MarketingChannel =
  | "facebook"
  | "whatsapp"
  | "messenger"
  | "copy_caption"
  | "copy_link"
  | "zip_download"
  | "web_share";

export type MarketingKitMediaItem = {
  kind: "image" | "video";
  url: string;
  filename: string;
  alt: string;
  oversized: boolean;
};

export type MarketingCaptionTemplate = {
  style: "short" | "detailed" | "offer";
  label_bn: string;
  label_en: string;
  text: string;
};

export type MarketingProductStats = {
  shares: number;
  visits: number;
  attributed_orders: number;
};

export type MarketingKitDetail = {
  product_id: string;
  product_title: string;
  product_slug: string;
  selling_price: number;
  price_warning: string | null;
  store_published: boolean;
  store_disabled_reason: string | null;
  store_slug: string | null;
  store_product_url: string | null;
  highlights: string[];
  delivery_line_bn: string;
  captions: MarketingCaptionTemplate[];
  media: MarketingKitMediaItem[];
  oversized_media: MarketingKitMediaItem[];
  marketing_footer: string;
  ai_generation_enabled: boolean;
  stats: MarketingProductStats;
};

export type MostSharedProductItem = {
  product_id: string;
  product_title: string;
  product_slug: string;
  image_src: string;
  shares: number;
  visits: number;
  attributed_orders: number;
};

export type PartnerMarketingStats = {
  total_shares: number;
  total_visits: number;
  total_attributed_orders: number;
  most_shared: MostSharedProductItem[];
};

export type MarketingUtmParams = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

const UTM_STORAGE_PREFIX = "implesia_mkt_utm_v1:";
const SESSION_KEY_STORAGE = "implesia_mkt_sess_v1";

/** Single source of truth for partner storefront base URL (ready for custom domains). */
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

export function buildStoreProductUtmUrl(
  storeSlug: string,
  productSlug: string,
  channel: string,
  options?: { origin?: string; customDomain?: string | null },
): string {
  const base = buildStoreBaseUrl(storeSlug, options);
  const ch = channel.trim().toLowerCase() || "direct";
  const params = new URLSearchParams({
    utm_source: ch,
    utm_medium: "share",
    utm_campaign: "kit",
    utm_content: ch,
  });
  return `${base}/products/${encodeURIComponent(productSlug.trim())}?${params.toString()}`;
}

export function buildFacebookShareUrl(productUrl: string, quote?: string): string {
  const params = new URLSearchParams({ u: productUrl });
  if (quote?.trim()) params.set("quote", quote.trim());
  return `https://www.facebook.com/sharer/sharer.php?${params.toString()}`;
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildMessengerShareUrl(productUrl: string): string {
  return `https://www.facebook.com/dialog/send?link=${encodeURIComponent(productUrl)}&redirect_uri=${encodeURIComponent(productUrl)}`;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string; error?: { message?: string } };
    if (typeof data.detail === "string" && data.detail.trim()) return data.detail;
    if (data.error?.message) return data.error.message;
  } catch {
    /* ignore */
  }
  return fallback;
}

export async function getMarketingKitDetail(productId: string): Promise<MarketingKitDetail> {
  const res = await fetch(
    `/api/dropshipper/marketing-kit/products/${encodeURIComponent(productId)}`,
    { cache: "no-store" },
  );
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to load marketing kit."));
  }
  return (await res.json()) as MarketingKitDetail;
}

export function getMarketingKitZipUrl(productId: string): string {
  return `/api/dropshipper/marketing-kit/products/${encodeURIComponent(productId)}/download.zip`;
}

export async function recordMarketingShare(
  productId: string,
  channel: MarketingChannel,
): Promise<MarketingProductStats | null> {
  try {
    const res = await fetch(
      `/api/dropshipper/marketing-kit/products/${encodeURIComponent(productId)}/share`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as MarketingProductStats;
  } catch {
    return null;
  }
}

export async function updateMarketingFooter(marketingFooter: string): Promise<string> {
  const res = await fetch("/api/dropshipper/marketing-kit/footer", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ marketing_footer: marketingFooter }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to save custom footer."));
  }
  const data = (await res.json()) as { marketing_footer?: string };
  return data.marketing_footer ?? marketingFooter;
}

export async function getPartnerMarketingStats(limit = 5): Promise<PartnerMarketingStats> {
  const res = await fetch(`/api/dropshipper/marketing-kit/stats?limit=${limit}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to load marketing stats."));
  }
  return (await res.json()) as PartnerMarketingStats;
}

/** First-touch UTM capture in sessionStorage (scoped per store slug). */
export function captureFirstTouchMarketingUtm(
  storeSlug: string,
  searchParams: URLSearchParams,
): MarketingUtmParams | null {
  if (typeof window === "undefined") return null;
  const campaign = searchParams.get("utm_campaign")?.trim();
  const source = searchParams.get("utm_source")?.trim();
  const medium = searchParams.get("utm_medium")?.trim();
  const content = searchParams.get("utm_content")?.trim();
  if (!campaign && !source) return null;

  const key = `${UTM_STORAGE_PREFIX}${storeSlug.toLowerCase()}`;
  const utm: MarketingUtmParams = {
    ...(source ? { utm_source: source.slice(0, 64) } : {}),
    ...(medium ? { utm_medium: medium.slice(0, 64) } : {}),
    ...(campaign ? { utm_campaign: campaign.slice(0, 64) } : {}),
    ...(content ? { utm_content: content.slice(0, 64) } : {}),
  };
  try {
    if (!window.sessionStorage.getItem(key)) {
      window.sessionStorage.setItem(key, JSON.stringify(utm));
    }
  } catch {
    /* ignore storage quota/privacy mode */
  }
  return utm;
}

export function readFirstTouchMarketingUtm(storeSlug: string): MarketingUtmParams {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(`${UTM_STORAGE_PREFIX}${storeSlug.toLowerCase()}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MarketingUtmParams;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getOrCreateMarketingSessionKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY_STORAGE, generated);
    return generated;
  } catch {
    return "";
  }
}

export async function sendPublicMarketingVisitBeacon(
  storeSlug: string,
  payload: { product_slug: string; channel: string; session_key: string },
): Promise<void> {
  const url = `${API_BASE_URL}/api/v1/public/stores/${encodeURIComponent(storeSlug)}/marketing-visit`;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    /* silent fire-and-forget beacon */
  }
}
