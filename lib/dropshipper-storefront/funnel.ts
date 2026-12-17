/**
 * Pure helpers for Dropshipper Storefront Phase 41:
 * - Bangladesh 11-digit phone normalization & silent incomplete-checkout trigger guard
 * - Single-Product Landing Funnel quote & order payload builders
 * - Storefront plan feature gating & CMS nav link resolution
 */

import type {
  PublicStoreOrderCreateRequest,
  PublicStoreOrderQuoteRequest,
  PublicStorePlanFeatures,
  PublicStorefront,
} from "@/lib/mart-api/public-stores";
import { turnstileRequestFields } from "@/lib/turnstile";

const BD_MOBILE_REGEX = /^01[3-9]\d{8}$/;

/**
 * Normalizes a Bangladesh mobile phone number into canonical 11-digit `01XXXXXXXXX` form.
 * Returns `null` if the input is not a valid 11-digit BD mobile number.
 */
export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  let candidate = digits;
  if (candidate.startsWith("880") && candidate.length === 13) {
    candidate = candidate.slice(2);
  } else if (candidate.startsWith("88") && candidate.length === 13) {
    candidate = candidate.slice(2);
  }
  return BD_MOBILE_REGEX.test(candidate) ? candidate : null;
}

/**
 * Decides whether the silent incomplete-checkout capture should fire for the current form state.
 * Requires a valid 11-digit BD phone, at least 1 item, and a changed dedupe key.
 */
export function evaluateIncompleteCapture(params: {
  phone: string;
  customerName: string;
  district: string;
  itemsCount: number;
  lastCapturedKey: string;
}): { shouldCapture: boolean; normalizedPhone: string | null; dedupeKey: string } {
  const normalizedPhone = normalizeBdPhone(params.phone);
  if (!normalizedPhone || params.itemsCount <= 0) {
    return { shouldCapture: false, normalizedPhone, dedupeKey: params.lastCapturedKey };
  }
  const dedupeKey = `${normalizedPhone}|${params.customerName.trim()}|${params.district.trim()}|${params.itemsCount}`;
  return {
    shouldCapture: dedupeKey !== params.lastCapturedKey,
    normalizedPhone,
    dedupeKey,
  };
}

export function buildFunnelQuotePayload(input: {
  productId: string;
  sourceType?: "implesia" | "external";
  variantId?: string | null;
  quantity: number;
  district?: string;
  area?: string;
  deliveryZone?: "inside" | "suburban" | "outside";
}): PublicStoreOrderQuoteRequest {
  const district = (input.district ?? "").trim();
  const payload: PublicStoreOrderQuoteRequest = {
    items: [
      {
        source_type: input.sourceType ?? "implesia",
        product_id: input.productId,
        variant_id: input.variantId ?? null,
        quantity: Math.max(1, Math.min(100, Math.floor(input.quantity || 1))),
      },
    ],
    district: input.deliveryZone ? district : district || "Dhaka",
    area: (input.area ?? "").trim(),
  };
  if (input.deliveryZone) {
    payload.delivery_zone = input.deliveryZone;
  }
  return payload;
}

export function buildFunnelOrderPayload(input: {
  productId: string;
  sourceType?: "implesia" | "external";
  variantId?: string | null;
  quantity: number;
  customerName: string;
  phone: string;
  district?: string;
  area?: string;
  deliveryZone?: "inside" | "suburban" | "outside";
  address: string;
  note?: string;
  turnstileToken?: string | null;
}): PublicStoreOrderCreateRequest {
  return {
    ...buildFunnelQuotePayload(input),
    customer_name: input.customerName.trim(),
    phone: normalizeBdPhone(input.phone) ?? input.phone.trim(),
    address: input.address.trim(),
    note: (input.note ?? "").trim(),
    ...turnstileRequestFields(input.turnstileToken),
  };
}

export type StoreBooleanFeature =
  | "allow_landing_funnel"
  | "allow_incomplete_recovery"
  | "allow_capi_and_gtm"
  | "allow_custom_domain"
  | "hide_powered_by";

/**
 * Evaluates a boolean plan feature gate from `PublicStorefront.plan_features`.
 * Defaults safely to `false` when `plan_features` is absent.
 */
export function isStoreFeatureAllowed(
  store: Pick<PublicStorefront, "plan_features"> | { plan_features?: Partial<PublicStorePlanFeatures> },
  feature: StoreBooleanFeature,
): boolean {
  return Boolean(store.plan_features?.[feature]);
}

/**
 * Resolves a partner-authored CMS link into a safe store-scoped URL.
 */
export function resolveStoreNavHref(slug: string, rawHref: string): string {
  const base = `/s/${slug}`;
  const href = rawHref.trim();
  if (!href || href === "/" || href === "#top") return base;
  if (href === "#products" || href === "#all-products") return `${base}#all-products`;
  if (href === "#about" || href === "/about") return `${base}/about`;
  if (href === "#faq" || href === "#faqs" || href === "/faqs") return `${base}/faqs`;
  if (
    href === "#returns" ||
    href === "#privacy" ||
    href === "#policies" ||
    href === "/policies"
  ) {
    return `${base}/policies`;
  }
  if (href === "#footer") return "#store-footer";
  if (href.startsWith("#")) return `${base}${href}`;
  if (href.startsWith("/s/")) return href;
  if (href.startsWith("/")) return `${base}${href}`;
  if (/^https:\/\//i.test(href) || href.startsWith("tel:") || href.startsWith("mailto:")) {
    return href;
  }
  return base;
}

/**
 * Validates a partner-authored external social URL (Facebook, Instagram, YouTube).
 * Rejects dangerous schemes (javascript:, data:, vbscript:) and bare non-URL strings
 * instead of blindly prefixing `https://` (A-07).
 */
export function safeExternalSocialUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
