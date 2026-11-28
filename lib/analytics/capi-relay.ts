/**
 * Non-blocking relay from the browser to `POST /api/v1/analytics/capi-event`
 * for ViewContent, AddToCart, and InitiateCheckout with the exact `event_id`
 * sent to `window.fbq` so Meta Events Manager deduplicates Browser + Server.
 */

import type { MappedAnalyticsEvent } from "@/lib/analytics/events";
import {
  currentOrderTracking,
  type OrderTracking,
} from "@/lib/analytics/order-tracking";
import { API_BASE_URL } from "@/lib/mart-api/media-url";

export type CapiFunnelEventName = "ViewContent" | "AddToCart" | "InitiateCheckout";

const RELAY_EVENTS = new Set<string>([
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
]);

export type CapiRelayPayload = {
  event_name: CapiFunnelEventName;
  event_id: string;
  event_source_url: string | null;
  fbc: string | null;
  fbp: string | null;
  content_ids: string[];
  value: number | null;
  num_items: number | null;
};

export function buildCapiRelayPayload(
  mapped: MappedAnalyticsEvent,
  tracking: OrderTracking,
): CapiRelayPayload | null {
  if (!RELAY_EVENTS.has(mapped.meta.name)) return null;
  const params = mapped.meta.params;
  const contentIds = Array.isArray(params.content_ids)
    ? params.content_ids.filter((x): x is string => typeof x === "string" && x.length > 0)
    : [];
  const value = typeof params.value === "number" && Number.isFinite(params.value)
    ? params.value
    : null;
  const numItems =
    typeof params.num_items === "number" && Number.isFinite(params.num_items)
      ? params.num_items
      : null;

  return {
    event_name: mapped.meta.name as CapiFunnelEventName,
    event_id: mapped.meta.eventID,
    event_source_url: tracking.event_source_url,
    fbc: tracking.fbc,
    fbp: tracking.fbp,
    content_ids: contentIds,
    value,
    num_items: numItems,
  };
}

export function relayMetaCapiEvent(
  mapped: MappedAnalyticsEvent,
  tracking?: OrderTracking,
): void {
  if (typeof window === "undefined") return;
  const payload = buildCapiRelayPayload(mapped, tracking ?? currentOrderTracking());
  if (!payload) return;

  const url = `${API_BASE_URL}/api/v1/analytics/capi-event`;
  const body = JSON.stringify(payload);

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(url, blob)) return;
    }
  } catch {
    /* fall through to keepalive fetch */
  }

  try {
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "omit",
    }).catch(() => undefined);
  } catch {
    /* analytics must never break UX */
  }
}
