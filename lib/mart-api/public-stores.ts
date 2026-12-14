/**
 * Public multi-tenant dropshipper storefront API client (`/api/v1/public/stores/*`).
 * Used by both server components (SSR metadata & pages) and client components (checkout).
 */

import { cache } from "react";

import { buildProductEdgeTag, buildStoreEdgeTag } from "@/lib/edge-tags";
import type { StoreTemplateId } from "@/lib/mart-api/dropshipper-store";
import { API_BASE_URL } from "@/lib/mart-api/media-url";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";
import { MartApiError, publicFetch } from "@/lib/mart-api/products";
import type { PublicStoreVersion } from "@/lib/storefront-engine/types";

export type PublicStoreThemeConfig = {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  button_color: string;
  button_text_color: string;
  header_bg: string;
  background_color: string;
};

export type PublicStoreBrandConfig = {
  shop_name: string;
  tagline: string;
  logo_url: string | null;
  favicon_url: string | null;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  announcement_text: string;
  announcement_enabled: boolean;
};

export type PublicStoreHeroConfig = {
  title: string;
  subtitle: string;
  cta_text: string;
  cta_href: string;
  banner_image_url: string | null;
  mobile_banner_url: string | null;
};

export type PublicStoreSectionConfig = {
  id: string;
  type:
    | "hero"
    | "trust_badges"
    | "featured_products"
    | "categories"
    | "all_products"
    | "promo_banner"
    | "reviews";
  enabled: boolean;
  title: string;
  subtitle: string;
  order: number;
};

export type PublicStorePlanFeatures = {
  plan_slug: string;
  plan_name: string;
  allow_landing_funnel: boolean;
  allow_incomplete_recovery: boolean;
  allow_capi_and_gtm: boolean;
  allow_custom_domain: boolean;
  hide_powered_by: boolean;
};

export type PublicStoreNavLink = {
  label: string;
  href: string;
};

export type PublicStoreNavbarConfig = {
  links?: PublicStoreNavLink[];
  show_search?: boolean;
  show_cart?: boolean;
  sticky?: boolean;
};

export type PublicStoreFooterConfig = {
  about_text?: string;
  quick_links?: PublicStoreNavLink[];
  show_social?: boolean;
  show_whatsapp?: boolean;
  copyright_text?: string;
};

export type PublicStorePagesConfig = {
  about?: string;
  faq?: string;
  return_policy?: string;
  privacy_policy?: string;
};

export type PublicStorefront = {
  slug: string;
  template_id: StoreTemplateId;
  theme_config: PublicStoreThemeConfig;
  brand_config: PublicStoreBrandConfig;
  hero_config: PublicStoreHeroConfig;
  sections_config: PublicStoreSectionConfig[];
  navbar_config?: PublicStoreNavbarConfig | null;
  footer_config?: PublicStoreFooterConfig | null;
  pages_config?: PublicStorePagesConfig | null;
  seo_title: string;
  seo_description: string;
  seo_og_image_url: string | null;
  google_site_verification: string | null;
  bing_site_verification: string | null;
  meta_pixel_id: string | null;
  gtm_id: string | null;
  ga4_measurement_id: string | null;
  tiktok_pixel_id: string | null;
  plan_features?: PublicStorePlanFeatures;
  primary_custom_domain?: string | null;
  orders_on_hold?: boolean;
  default_language?: "bn" | "en";
  published_version?: PublicStoreVersion | null;
};

export type PublicStoreVariant = {
  id: string;
  options: Record<string, string>;
  label: string;
  sku: string;
  selling_price: number;
  stock_quantity: number | null;
  weight_grams: number | null;
  is_active: boolean;
};

export type PublicStoreMediaItem = {
  kind: "image" | "video" | "youtube";
  url: string;
  youtube_id: string;
  thumbnail: string;
  alt: string;
};

export type PublicStoreProduct = {
  id: string;
  product_id: string;
  source_type?: "implesia" | "external";
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category_slug: string;
  category_name: string;
  selling_price: number;
  compare_at_price: number | null;
  stock_quantity: number | null;
  in_stock: boolean;
  weight_grams: number | null;
  has_variants: boolean;
  is_featured: boolean;
  image_src: string;
  media: PublicStoreMediaItem[];
  variants: PublicStoreVariant[];
  highlights?: string[];
  specs?: Array<{ label: string; value: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  is_verified?: boolean;
  verified_label?: string | null;
  warranty_summary?: string | null;
};

export type PublicStoreReviewItem = {
  id: string;
  product_id: string;
  product_slug: string;
  product_title: string;
  reviewer_name: string;
  rating: number;
  headline: string;
  comment: string;
  is_verified_purchase: boolean;
  created_at: string;
};

export type PublicStoreReviewListResponse = {
  items: PublicStoreReviewItem[];
  total: number;
  average_rating: number;
};

export type PublicStoreProductListResponse = {
  items: PublicStoreProduct[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type PublicStoreOrderItemInput = {
  source_type?: "implesia" | "external";
  product_id: string;
  variant_id?: string | null;
  quantity: number;
};

export type PublicStoreOrderQuoteRequest = {
  items: PublicStoreOrderItemInput[];
  district: string;
  area?: string;
  delivery_zone?: "inside" | "suburban" | "outside" | null;
};

export type PublicStoreOrderQuoteLine = {
  product_id: string;
  variant_id: string | null;
  title: string;
  slug: string;
  image_src: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

export type PublicStoreOrderQuoteResponse = {
  lines: PublicStoreOrderQuoteLine[];
  delivery_zone: string;
  total_weight_grams: number;
  subtotal: number;
  shipping: number;
  total: number;
};

export type PublicStoreOrderCreateRequest = PublicStoreOrderQuoteRequest & {
  customer_name: string;
  phone: string;
  address: string;
  note?: string;
  turnstile_token?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

export type PublicStoreOrderCreateResponse = {
  order_number: string;
  analytics_event_id: string;
  status: string;
  subtotal: number;
  shipping: number;
  total: number;
  created_at: string;
};

const SSR_TIMEOUT_MS = 6_000;

/** Page ISR lifetime for `/s/[slug]`. Kept in lockstep with `export const revalidate`. */
export const STOREFRONT_PAGE_REVALIDATE_SECONDS = 300;

/**
 * Node keeps the tagged fetch in the process data cache (`revalidateTag` clears
 * that one process). Cloudflare Workers do not: staging has no KV binding, so
 * vinext falls back to isolate-local memory, and a purge handled by another
 * isolate cannot see it. Persisting the published JSON there re-caches a 200
 * after `/api/internal/revalidate` has already purged the HTML edge entry.
 */
export function storefrontFetchPersistsAcrossRequests(): boolean {
  const userAgent = globalThis.navigator?.userAgent ?? "";
  return !userAgent.includes("Cloudflare-Workers");
}

function acceptHeaders(extra?: RequestInit): Headers {
  const headers = new Headers(extra?.headers);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  return headers;
}

/**
 * Read init for public store JSON.
 *
 * On Workers the subrequest is `cache: "no-store"` so Cloudflare cannot replay
 * `Cache-Control: public, s-maxage, stale-while-revalidate` from the API.
 * `cache: "no-store"` on the page render itself would mark `/s/[slug]` dynamic
 * and drop Workers Cache; callers on Workers run this fetch inside
 * `unstable_cache` so the page stays ISR and still collects `store:<slug>`.
 * On Node the same call keeps the 300s tagged fetch cache.
 */
export function publicStorefrontReadInit(tags: string[], extra?: RequestInit): RequestInit {
  const base: RequestInit = {
    ...extra,
    headers: acceptHeaders(extra),
    credentials: "omit",
  };
  if (!storefrontFetchPersistsAcrossRequests()) {
    return { ...base, cache: "no-store" };
  }
  const liveTags = tags.filter((tag) => tag.length > 0);
  return {
    ...base,
    next: { revalidate: STOREFRONT_PAGE_REVALIDATE_SECONDS, tags: liveTags },
  };
}

async function withStorefrontReadCache<T>(
  keyParts: string[],
  tags: string[],
  load: () => Promise<T>,
): Promise<T> {
  if (storefrontFetchPersistsAcrossRequests()) return load();
  const liveTags = tags.filter((tag) => tag.length > 0);
  if (liveTags.length === 0) return load();
  // Imported only on Workers. Next.js rejects `revalidate: 0`; vinext treats
  // it as "do not store". The page segment `revalidate = 300` is unchanged,
  // and the tags still purge that HTML.
  const { unstable_cache } = await import("next/cache");
  return unstable_cache(load, keyParts, { revalidate: 0, tags: liveTags })();
}

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    return parseApiErrorBody(await response.json(), fallback).message;
  } catch {
    /* ignore malformed JSON */
  }
  return fallback;
}

export type PublicStorefrontResult =
  | { status: "ok"; store: PublicStorefront }
  | { status: "redirect"; targetSlug: string }
  | { status: "not_found" }
  | { status: "error"; httpStatus?: number; reason: string };

export function extractRedirectSlug(
  headers: Pick<Headers, "get">,
  fallbackBody?: { redirect_slug?: unknown } | null,
): string | null {
  const fromHeader = headers.get("x-store-redirect-slug")?.trim().toLowerCase();
  if (fromHeader) return fromHeader;
  const fromBody =
    fallbackBody && typeof fallbackBody.redirect_slug === "string"
      ? fallbackBody.redirect_slug.trim().toLowerCase()
      : "";
  if (fromBody) return fromBody;
  const location = headers.get("location")?.trim() ?? "";
  const match = location.match(/\/public\/stores\/([a-z0-9-]+)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export async function fetchPublicStorefrontResult(
  slug: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PublicStorefrontResult> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return { status: "not_found" };
  const encoded = encodeURIComponent(normalized);
  try {
    const response = await fetchImpl(
      `${API_BASE_URL}/api/v1/public/stores/${encoded}`,
      publicStorefrontReadInit([buildStoreEdgeTag(normalized)], {
        redirect: "manual",
        signal: AbortSignal.timeout(SSR_TIMEOUT_MS),
      }),
    );

    if (
      response.status === 301 ||
      response.status === 302 ||
      response.status === 307 ||
      response.status === 308
    ) {
      let body: { redirect_slug?: unknown } | null = null;
      try {
        body = (await response.json()) as { redirect_slug?: unknown };
      } catch {
        /* ignore empty redirect body */
      }
      const targetSlug = extractRedirectSlug(response.headers, body);
      if (targetSlug && targetSlug !== normalized) {
        return { status: "redirect", targetSlug };
      }
      return { status: "not_found" };
    }

    if (response.status === 404) {
      return { status: "not_found" };
    }

    if (!response.ok) {
      const reason = `Upstream API returned HTTP ${response.status}`;
      console.error("[public-storefront] upstream error", {
        slug: normalized,
        httpStatus: response.status,
      });
      return { status: "error", httpStatus: response.status, reason };
    }

    const store = (await response.json()) as PublicStorefront;
    return { status: "ok", store };
  } catch (err) {
    const reason =
      err instanceof Error
        ? err.name === "TimeoutError" || err.name === "AbortError"
          ? "timeout"
          : err.message
        : "network_error";
    console.error("[public-storefront] fetch exception", {
      slug: normalized,
      reason,
    });
    return { status: "error", reason };
  }
}

/**
 * Request-scoped deduplicated SSR loader returning a discriminated result so
 * callers only call `notFound()` on a genuine 404, redirect on 301, and render
 * a retryable error page on 5xx / timeout.
 */
export const getPublicStorefrontResult = cache(
  async (slug: string): Promise<PublicStorefrontResult> => {
    const normalized = slug.trim().toLowerCase();
    if (!normalized) return { status: "not_found" };
    return withStorefrontReadCache(
      ["public-storefront", normalized],
      [buildStoreEdgeTag(normalized)],
      () => fetchPublicStorefrontResult(normalized),
    );
  },
);

/**
 * Compatibility helper returning the resolved storefront or `null`.
 * Prefer `getPublicStorefrontResult` in SSR layouts/pages so 5xx/timeout never renders 404.
 */
export const getPublicStorefront = cache(
  async (slug: string): Promise<PublicStorefront | null> => {
    const result = await getPublicStorefrontResult(slug);
    return result.status === "ok" ? result.store : null;
  },
);

export async function getPublicStoreProducts(
  slug: string,
  params: {
    q?: string;
    category?: string;
    featured?: boolean;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<PublicStoreProductListResponse> {
  const normalized = slug.trim().toLowerCase();
  const encoded = encodeURIComponent(normalized);
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.category) sp.set("category", params.category);
  if (params.featured !== undefined) sp.set("featured", String(params.featured));
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("page_size", String(params.pageSize));
  const qs = sp.toString();

  try {
    const response = await withStorefrontReadCache(
      ["public-store-products", normalized, qs],
      [buildStoreEdgeTag(normalized)],
      () =>
        fetch(
          `${API_BASE_URL}/api/v1/public/stores/${encoded}/products${qs ? `?${qs}` : ""}`,
          publicStorefrontReadInit([buildStoreEdgeTag(normalized)], {
            signal: AbortSignal.timeout(SSR_TIMEOUT_MS),
          }),
        ),
    );
    if (!response.ok) {
      return { items: [], total: 0, page: 1, page_size: 24, pages: 0 };
    }
    return (await response.json()) as PublicStoreProductListResponse;
  } catch {
    return { items: [], total: 0, page: 1, page_size: 24, pages: 0 };
  }
}

export const getPublicStoreProduct = cache(
  async (slug: string, productSlug: string): Promise<PublicStoreProduct | null> => {
    const normalizedStore = slug.trim().toLowerCase();
    const normalizedProduct = productSlug.trim();
    const encodedStore = encodeURIComponent(normalizedStore);
    const encodedProduct = encodeURIComponent(normalizedProduct);
    if (!encodedStore || !encodedProduct) return null;
    try {
      const productTags = [
        buildStoreEdgeTag(normalizedStore),
        buildProductEdgeTag(normalizedStore, normalizedProduct),
      ];
      const response = await withStorefrontReadCache(
        ["public-store-product", normalizedStore, normalizedProduct],
        productTags,
        () =>
          fetch(
            `${API_BASE_URL}/api/v1/public/stores/${encodedStore}/products/${encodedProduct}`,
            publicStorefrontReadInit(productTags, {
              signal: AbortSignal.timeout(SSR_TIMEOUT_MS),
            }),
          ),
      );
      if (!response.ok) return null;
      return (await response.json()) as PublicStoreProduct;
    } catch {
      return null;
    }
  },
);

export async function quotePublicStoreOrder(
  slug: string,
  payload: PublicStoreOrderQuoteRequest,
): Promise<PublicStoreOrderQuoteResponse> {
  const encoded = encodeURIComponent(slug.trim().toLowerCase());
  const response = await publicFetch(`/api/v1/public/stores/${encoded}/orders/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new MartApiError(
      await readApiError(response, "Could not calculate delivery quote."),
    );
  }
  return (await response.json()) as PublicStoreOrderQuoteResponse;
}

export async function createPublicStoreOrder(
  slug: string,
  payload: PublicStoreOrderCreateRequest,
  idempotencyKey: string,
): Promise<PublicStoreOrderCreateResponse> {
  const encoded = encodeURIComponent(slug.trim().toLowerCase());
  const response = await publicFetch(`/api/v1/public/stores/${encoded}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new MartApiError(
      await readApiError(response, "Could not place your order. Please try again."),
    );
  }
  return (await response.json()) as PublicStoreOrderCreateResponse;
}

export type PublicIncompleteCheckoutPayload = {
  customer_name?: string;
  phone: string;
  district?: string;
  area?: string;
  address?: string;
  items?: Array<Record<string, unknown>>;
  estimated_total?: number;
  source_path?: string;
};

/**
 * Silent, non-blocking abandoned checkout auto-capture.
 * Never throws or surfaces errors to shoppers.
 */
export async function capturePublicIncompleteCheckout(
  slug: string,
  payload: PublicIncompleteCheckoutPayload,
): Promise<void> {
  try {
    const encoded = encodeURIComponent(slug.trim().toLowerCase());
    if (!encoded) return;
    await publicFetch(`/api/v1/public/stores/${encoded}/incomplete-checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    /* intentionally silent — never disrupt checkout UX */
  }
}

export async function getPublicStoreReviews(
  slug: string,
  options?: { productSlug?: string; limit?: number },
): Promise<PublicStoreReviewListResponse> {
  try {
    const normalized = slug.trim().toLowerCase();
    const encoded = encodeURIComponent(normalized);
    const qs = new URLSearchParams();
    if (options?.productSlug) qs.set("product_slug", options.productSlug);
    if (options?.limit) qs.set("limit", String(options.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const response = await withStorefrontReadCache(
      ["public-store-reviews", normalized, suffix],
      [buildStoreEdgeTag(normalized)],
      () =>
        fetch(
          `${API_BASE_URL}/api/v1/public/stores/${encoded}/reviews${suffix}`,
          publicStorefrontReadInit([buildStoreEdgeTag(normalized)], {
            signal: AbortSignal.timeout(SSR_TIMEOUT_MS),
          }),
        ),
    );
    if (!response.ok) return { items: [], total: 0, average_rating: 0 };
    return (await response.json()) as PublicStoreReviewListResponse;
  } catch {
    return { items: [], total: 0, average_rating: 0 };
  }
}

export async function getPublicStoreDraftPreview(
  slug: string,
  token: string,
): Promise<PublicStorefront | null> {
  try {
    const encoded = encodeURIComponent(slug.trim().toLowerCase());
    const response = await publicFetch(
      `/api/v1/public/stores/${encoded}/draft-preview?token=${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;
    return (await response.json()) as PublicStorefront;
  } catch {
    return null;
  }
}

export async function getPublicStoreDraftPreviewProducts(
  slug: string,
  token: string,
  params: {
    q?: string;
    category?: string;
    featured?: boolean;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<PublicStoreProductListResponse> {
  try {
    const encoded = encodeURIComponent(slug.trim().toLowerCase());
    const qs = new URLSearchParams();
    qs.set("token", token);
    if (params.q?.trim()) qs.set("q", params.q.trim());
    if (params.category?.trim()) qs.set("category", params.category.trim());
    if (params.featured !== undefined) qs.set("featured", String(params.featured));
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("page_size", String(Math.min(60, Math.max(1, params.pageSize))));
    const response = await publicFetch(
      `/api/v1/public/stores/${encoded}/draft-preview/products?${qs.toString()}`,
      { cache: "no-store" },
    );
    if (!response.ok) {
      return { items: [], total: 0, page: 1, page_size: params.pageSize ?? 24, pages: 0 };
    }
    return (await response.json()) as PublicStoreProductListResponse;
  } catch {
    return { items: [], total: 0, page: 1, page_size: params.pageSize ?? 24, pages: 0 };
  }
}

export async function getPublicStoreDraftPreviewProduct(
  slug: string,
  productSlug: string,
  token: string,
): Promise<PublicStoreProduct | null> {
  try {
    const encodedSlug = encodeURIComponent(slug.trim().toLowerCase());
    const encodedProd = encodeURIComponent(productSlug.trim());
    const response = await publicFetch(
      `/api/v1/public/stores/${encodedSlug}/draft-preview/products/${encodedProd}?token=${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;
    return (await response.json()) as PublicStoreProduct;
  } catch {
    return null;
  }
}

export type PublicStoreTrackingStep = {
  key: string;
  label_bn: string;
  label_en: string;
  completed: boolean;
  current: boolean;
  timestamp_dhaka: string | null;
};

export type PublicStoreOrderTrackingItem = {
  title: string;
  variant_label: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

export type PublicStoreOrderTrackingResponse = {
  order_number: string;
  status_key: string;
  status_label_bn: string;
  status_label_en: string;
  placed_at_dhaka: string;
  items: PublicStoreOrderTrackingItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  delivery_summary: string;
  courier_name: string | null;
  tracking_code: string | null;
  timeline: PublicStoreTrackingStep[];
  shop_name: string;
  shop_phone: string;
  show_powered_by: boolean;
};

export async function lookupPublicStoreOrderTracking(
  slug: string,
  payload: { token?: string; order_number?: string; phone?: string },
): Promise<PublicStoreOrderTrackingResponse> {
  const encoded = encodeURIComponent(slug.trim().toLowerCase());
  const response = await publicFetch(
    `/api/v1/public/stores/${encoded}/order-tracking`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    throw new MartApiError(
      await readApiError(
        response,
        "অর্ডারটি খুঁজে পাওয়া যায়নি। অর্ডার নম্বর এবং ফোন নম্বর সঠিকভাবে দিন।",
      ),
    );
  }
  return (await response.json()) as PublicStoreOrderTrackingResponse;
}
