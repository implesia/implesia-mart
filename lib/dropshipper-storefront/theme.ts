/**
 * Pure utilities for multi-tenant dropshipper storefronts:
 * - Strict XSS-safe tracking ID validation (Meta Pixel, GTM, GA4, TikTok, Site Verification)
 * - CSS custom property mapping from StoreThemeConfig
 * - Store-scoped cart storage (`implesia.ds.cart.<slug>`) for complete cart isolation
 */

import type { CSSProperties } from "react";

import type { PublicStoreThemeConfig } from "@/lib/mart-api/public-stores";

export const STORE_TRACKING_PATTERNS = {
  metaPixelId: /^\d{10,20}$/,
  gtmId: /^GTM-[A-Z0-9]{4,16}$/,
  ga4MeasurementId: /^G-[A-Z0-9]{6,16}$/,
  tiktokPixelId: /^[A-Z0-9]{8,32}$/,
  siteVerification: /^[A-Za-z0-9._-]{8,120}$/,
  hexColor: /^#[0-9A-Fa-f]{6}$/,
} as const;

export const DEFAULT_STORE_THEME: PublicStoreThemeConfig = {
  primary_color: "#4F46E5",
  secondary_color: "#0F172A",
  accent_color: "#10B981",
  button_color: "#4F46E5",
  button_text_color: "#FFFFFF",
  header_bg: "#FFFFFF",
  background_color: "#F8FAFC",
};

function sanitizePattern(
  value: string | null | undefined,
  pattern: RegExp,
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("<") || trimmed.includes(">")) return null;
  return pattern.test(trimmed) ? trimmed : null;
}

export function isValidMetaPixelId(value: string | null | undefined): boolean {
  return sanitizePattern(value, STORE_TRACKING_PATTERNS.metaPixelId) !== null;
}

export function isValidGtmId(value: string | null | undefined): boolean {
  return sanitizePattern(value, STORE_TRACKING_PATTERNS.gtmId) !== null;
}

export function isValidGa4MeasurementId(value: string | null | undefined): boolean {
  return sanitizePattern(value, STORE_TRACKING_PATTERNS.ga4MeasurementId) !== null;
}

export function isValidTikTokPixelId(value: string | null | undefined): boolean {
  return sanitizePattern(value, STORE_TRACKING_PATTERNS.tiktokPixelId) !== null;
}

export function isValidSiteVerification(value: string | null | undefined): boolean {
  return sanitizePattern(value, STORE_TRACKING_PATTERNS.siteVerification) !== null;
}

export type SanitizedStoreTracking = {
  metaPixelId: string | null;
  gtmId: string | null;
  ga4MeasurementId: string | null;
  tiktokPixelId: string | null;
};

export function sanitizeStoreTrackingIds(input: {
  meta_pixel_id?: string | null;
  gtm_id?: string | null;
  ga4_measurement_id?: string | null;
  tiktok_pixel_id?: string | null;
}): SanitizedStoreTracking {
  return {
    metaPixelId: sanitizePattern(input.meta_pixel_id, STORE_TRACKING_PATTERNS.metaPixelId),
    gtmId: sanitizePattern(input.gtm_id, STORE_TRACKING_PATTERNS.gtmId),
    ga4MeasurementId: sanitizePattern(
      input.ga4_measurement_id,
      STORE_TRACKING_PATTERNS.ga4MeasurementId,
    ),
    tiktokPixelId: sanitizePattern(
      input.tiktok_pixel_id,
      STORE_TRACKING_PATTERNS.tiktokPixelId,
    ),
  };
}

export function safeHexColor(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return STORE_TRACKING_PATTERNS.hexColor.test(trimmed) ? trimmed : fallback;
}

export type StoreThemeCssVars = {
  "--ds-primary": string;
  "--ds-secondary": string;
  "--ds-accent": string;
  "--ds-btn": string;
  "--ds-btn-text": string;
  "--ds-header-bg": string;
  "--ds-bg": string;
};

export function buildStoreThemeCssVars(
  theme?: Partial<PublicStoreThemeConfig> | null,
): StoreThemeCssVars {
  return {
    "--ds-primary": safeHexColor(theme?.primary_color, DEFAULT_STORE_THEME.primary_color),
    "--ds-secondary": safeHexColor(theme?.secondary_color, DEFAULT_STORE_THEME.secondary_color),
    "--ds-accent": safeHexColor(theme?.accent_color, DEFAULT_STORE_THEME.accent_color),
    "--ds-btn": safeHexColor(theme?.button_color, DEFAULT_STORE_THEME.button_color),
    "--ds-btn-text": safeHexColor(
      theme?.button_text_color,
      DEFAULT_STORE_THEME.button_text_color,
    ),
    "--ds-header-bg": safeHexColor(theme?.header_bg, DEFAULT_STORE_THEME.header_bg),
    "--ds-bg": safeHexColor(theme?.background_color, DEFAULT_STORE_THEME.background_color),
  };
}

export function storeThemeStyle(theme?: Partial<PublicStoreThemeConfig> | null): CSSProperties {
  return buildStoreThemeCssVars(theme) as unknown as CSSProperties;
}

// ---------------------------------------------------------------------------
// Store-scoped Cart Storage (implesia.ds.cart.<slug>)
// ---------------------------------------------------------------------------

export type StoreCartItem = {
  productId: string;
  sourceType?: "implesia" | "external";
  variantId: string | null;
  slug: string;
  title: string;
  variantLabel: string | null;
  imageSrc: string;
  unitPrice: number;
  quantity: number;
  maxStock: number | null;
};

export interface CartStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function storeCartStorageKey(slug: string): string {
  const normalized = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `implesia.ds.cart.${normalized || "default"}`;
}

export function cartItemKey(productId: string, variantId: string | null): string {
  return `${productId}::${variantId ?? "base"}`;
}

export function readStoreCart(
  slug: string,
  storage?: CartStorageLike | null,
): StoreCartItem[] {
  const target = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target) return [];
  try {
    const raw = target.getItem(storeCartStorageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoreCartItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as StoreCartItem).productId === "string" &&
        typeof (item as StoreCartItem).slug === "string" &&
        typeof (item as StoreCartItem).title === "string" &&
        typeof (item as StoreCartItem).unitPrice === "number" &&
        typeof (item as StoreCartItem).quantity === "number" &&
        (item as StoreCartItem).quantity > 0,
    );
  } catch {
    return [];
  }
}

export function writeStoreCart(
  slug: string,
  items: StoreCartItem[],
  storage?: CartStorageLike | null,
): void {
  const target = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target) return;
  const key = storeCartStorageKey(slug);
  try {
    if (items.length === 0) {
      target.removeItem(key);
    } else {
      target.setItem(key, JSON.stringify(items));
    }
  } catch {
    /* ignore storage quota / private mode failures */
  }
}

export function upsertStoreCartItem(
  items: StoreCartItem[],
  incoming: Omit<StoreCartItem, "quantity"> & { quantity?: number },
): StoreCartItem[] {
  const addQty = Math.max(1, Math.min(100, Math.floor(incoming.quantity ?? 1)));
  const key = cartItemKey(incoming.productId, incoming.variantId);
  const existing = items.find((i) => cartItemKey(i.productId, i.variantId) === key);
  if (!existing) {
    const capped =
      incoming.maxStock !== null && incoming.maxStock > 0
        ? Math.min(addQty, incoming.maxStock)
        : addQty;
    return [...items, { ...incoming, quantity: capped }];
  }
  return items.map((item) => {
    if (cartItemKey(item.productId, item.variantId) !== key) return item;
    const nextQty = item.quantity + addQty;
    const maxCap =
      incoming.maxStock !== null && incoming.maxStock > 0
        ? Math.min(100, incoming.maxStock)
        : 100;
    return {
      ...item,
      unitPrice: incoming.unitPrice,
      imageSrc: incoming.imageSrc || item.imageSrc,
      title: incoming.title || item.title,
      maxStock: incoming.maxStock,
      quantity: Math.min(nextQty, maxCap),
    };
  });
}

export function updateStoreCartQuantity(
  items: StoreCartItem[],
  productId: string,
  variantId: string | null,
  quantity: number,
): StoreCartItem[] {
  const key = cartItemKey(productId, variantId);
  const nextQty = Math.floor(quantity);
  if (nextQty <= 0) {
    return items.filter((item) => cartItemKey(item.productId, item.variantId) !== key);
  }
  return items.map((item) => {
    if (cartItemKey(item.productId, item.variantId) !== key) return item;
    const maxCap =
      item.maxStock !== null && item.maxStock > 0 ? Math.min(100, item.maxStock) : 100;
    return { ...item, quantity: Math.min(nextQty, maxCap) };
  });
}

export function removeStoreCartItem(
  items: StoreCartItem[],
  productId: string,
  variantId: string | null,
): StoreCartItem[] {
  const key = cartItemKey(productId, variantId);
  return items.filter((item) => cartItemKey(item.productId, item.variantId) !== key);
}

export function storeCartTotals(items: StoreCartItem[]): {
  itemCount: number;
  subtotal: number;
} {
  return items.reduce(
    (acc, item) => ({
      itemCount: acc.itemCount + item.quantity,
      subtotal: acc.subtotal + item.unitPrice * item.quantity,
    }),
    { itemCount: 0, subtotal: 0 },
  );
}
