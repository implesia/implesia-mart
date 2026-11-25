import assert from "node:assert/strict";
import test from "node:test";

import {
  getAreaSuggestions,
  getDistrictSuggestions,
  getPublicDeliveryLocations,
  normalizeDistrictLookup,
  resetDeliveryLocationsCache,
  type DeliveryLocationsCatalog,
} from "@/lib/mart-api/delivery";
import { sanitizePublicCourierEvents } from "@/lib/mart-api/orders";

test("sanitizePublicCourierEvents strips _approval_pending, fraud_score, and internal notes", () => {
  const cleaned = sanitizePublicCourierEvents([
    {
      status: "delivered_approval_pending",
      tracking_message: "Rider submitted delivered_approval_pending",
      fraud_score: 0.15,
      internal_note: "STAFF_ONLY_SECRET",
      timestamp: "2026-11-25T10:00:00Z",
    },
    {
      status: "in_review",
      message: "Parcel arrived at Mirpur sorting hub",
      hub: "Mirpur Hub",
      created_at: "2026-11-25T08:00:00Z",
    },
    {
      status: "delivered",
      label: "Delivered",
      message: "Handed over to recipient",
      location: "Dhanmondi",
      timestamp: "2026-11-25T14:00:00Z",
    },
  ]);

  assert.equal(cleaned.length, 3);
  const serialized = JSON.stringify(cleaned).toLowerCase();
  assert.equal(serialized.includes("approval_pending"), false);
  assert.equal(serialized.includes("fraud_score"), false);
  assert.equal(serialized.includes("staff_only_secret"), false);

  assert.equal(cleaned[0]?.status, "in_transit");
  assert.equal(cleaned[0]?.label, "Delivery Update in Progress");
  assert.equal(cleaned[1]?.location, "Mirpur Hub");
  assert.equal(cleaned[2]?.status, "delivered");
  assert.equal(cleaned[2]?.location, "Dhanmondi");
});

test("district and area suggestions support English, Bengali aliases, and prefix matching", () => {
  const catalog: DeliveryLocationsCatalog = {
    provider: "steadfast",
    districts: [
      { name: "Chattogram", areas: ["Pahartali", "Agrabad"] },
      { name: "Dhaka", areas: ["Dhanmondi", "Mirpur", "Uttara"] },
    ],
    totalAreas: 5,
  };

  assert.deepEqual(getDistrictSuggestions(catalog), ["Chattogram", "Dhaka"]);
  assert.equal(normalizeDistrictLookup("ঢাকা"), "dhaka");
  assert.equal(normalizeDistrictLookup("চট্টগ্রাম"), "chattogram");
  assert.deepEqual(getAreaSuggestions(catalog, "Dhaka"), ["Dhanmondi", "Mirpur", "Uttara"]);
  assert.deepEqual(getAreaSuggestions(catalog, "ঢাকা"), ["Dhanmondi", "Mirpur", "Uttara"]);
  assert.deepEqual(getAreaSuggestions(catalog, "Chatto"), ["Pahartali", "Agrabad"]);
  assert.deepEqual(getAreaSuggestions(catalog, "UnknownCity"), []);
});

test("getPublicDeliveryLocations caches responses and degrades gracefully on error without throwing", async () => {
  resetDeliveryLocationsCache();
  const origFetch = globalThis.fetch;
  let hits = 0;

  try {
    // Network failure -> graceful empty fallback (never throws / never blocks checkout)
    globalThis.fetch = (async () => {
      hits += 1;
      throw new Error("Network down");
    }) as unknown as typeof fetch;

    const failed = await getPublicDeliveryLocations();
    assert.deepEqual(failed.districts, []);
    assert.equal(failed.totalAreas, 0);
    assert.equal(hits, 1);

    // Valid response -> cached for subsequent calls
    globalThis.fetch = (async () => {
      hits += 1;
      return new Response(
        JSON.stringify({
          provider: "steadfast",
          districts: [{ name: "Dhaka", areas: ["Mirpur", "Banani"] }],
          total_areas: 2,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const first = await getPublicDeliveryLocations();
    assert.equal(first.districts.length, 1);
    assert.deepEqual(first.districts[0]?.areas, ["Mirpur", "Banani"]);
    assert.equal(hits, 2);

    const second = await getPublicDeliveryLocations();
    assert.equal(second.totalAreas, 2);
    assert.equal(hits, 2); // Served from in-memory cache
  } finally {
    globalThis.fetch = origFetch;
    resetDeliveryLocationsCache();
  }
});
