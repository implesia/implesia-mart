"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  captureFirstTouchMarketingUtm,
  getOrCreateMarketingSessionKey,
  sendPublicMarketingVisitBeacon,
} from "@/lib/mart-api/dropshipper-marketing";

/**
 * Lightweight, theme-agnostic storefront marketing attribution beacon.
 * - Captures first-touch UTM query params in sessionStorage for checkout attribution.
 * - Sends a single deduped visit beacon when a shopper lands on a product page
 *   from a partner Marketing Kit share link (`utm_campaign=kit`).
 */
export function StoreMarketingBeacon({ storeSlug }: { storeSlug: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const firedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!storeSlug || !searchParams) return;
    const utm = captureFirstTouchMarketingUtm(storeSlug, searchParams);
    if (!utm || utm.utm_campaign !== "kit") return;

    const match = pathname?.match(/\/(?:products|lp)\/([^/?#]+)/);
    const productSlug = match?.[1] ? decodeURIComponent(match[1]) : "";
    if (!productSlug) return;

    const dedupeKey = `${storeSlug}:${productSlug}:${utm.utm_source || "direct"}`;
    if (firedKeyRef.current === dedupeKey) return;
    firedKeyRef.current = dedupeKey;

    const sessionKey = getOrCreateMarketingSessionKey();
    void sendPublicMarketingVisitBeacon(storeSlug, {
      product_slug: productSlug,
      channel: utm.utm_source || "direct",
      session_key: sessionKey,
    });
  }, [storeSlug, pathname, searchParams]);

  return null;
}
