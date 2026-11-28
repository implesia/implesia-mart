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
  const sanitized = sanitizePublicCourierEvents([
    {
      status: "in_review",
      message: "Parcel received at Mirpur Hub",
      location: "Mirpur Hub, Dhaka",
      timestamp: "2026-11-25T08:00:00Z",
    },
    {
      status: "delivered_approval_pending",
      label: "delivered_approval_pending",
      message: "Rider marked delivered_approval_pending (fraud_score: 0.1)",
      location: "internal_note: call supervisor",
      timestamp: "2026-11-25T10:30:00Z",
    },
    {
      status: "cancelled_return_received",
      tracking_message: "Parcel returned to merchant",
      created_at: "2026-11-25T14:00:00Z",
    },
  ]);

  assert.equal(sanitized.length, 3);

  assert.equal(sanitized[0]?.status, "in_review");
  assert.equal(sanitized[0]?.label, "Courier Processing");
  assert.equal(sanitized[0]?.message, "Parcel received at Mirpur Hub");
  assert.equal(sanitized[0]?.location, "Mirpur Hub, Dhaka");

  // Unconfirmed *_approval_pending & internal data NEVER leak
  assert.equal(sanitized[1]?.status, "in_transit");
  assert.equal(sanitized[1]?.label, "Delivery Update in Progress");
  assert.equal(sanitized[1]?.location, null);
  const serialized = JSON.stringify(sanitized[1]).toLowerCase();
  assert.equal(serialized.includes("approval_pending"), false);
  assert.equal(serialized.includes("fraud_score"), false);
  assert.equal(serialized.includes("internal_note"), false);

  assert.equal(sanitized[2]?.status, "returned");
  assert.equal(sanitized[2]?.label, "Returned to Merchant");
});

test("district and area suggestions match English and Bangla aliases and degrade safely when empty", () => {
  const catalog: DeliveryLocationsCatalog = {
    provider: "steadfast",
    totalAreas: 4,
    districts: [
      { name: "Chattogram", areas: ["Agrabad", "Pahartali"] },
      { name: "Dhaka", areas: ["Dhanmondi", "Mirpur"] },
    ],
  };

  assert.deepEqual(getDistrictSuggestions(catalog), ["Chattogram", "Dhaka"]);
  assert.deepEqual(getAreaSuggestions(catalog, "Dhaka"), ["Dhanmondi", "Mirpur"]);
  assert.deepEqual(getAreaSuggestions(catalog, "  dhaka  "), ["Dhanmondi", "Mirpur"]);
  assert.deepEqual(getAreaSuggestions(catalog, "ঢাকা"), ["Dhanmondi", "Mirpur"]);
  assert.deepEqual(getAreaSuggestions(catalog, "চট্টগ্রাম"), ["Agrabad", "Pahartali"]);
  assert.equal(normalizeDistrictLookup("ঢাকা জেলা"), "dhaka");
  assert.deepEqual(getAreaSuggestions(catalog, "UnknownCity"), []);
  assert.deepEqual(
    getAreaSuggestions({ provider: "steadfast", districts: [], totalAreas: 0 }, "Dhaka"),
    [],
  );
});

test("getPublicDeliveryLocations caches responses and falls back to empty catalog on network failure", async () => {
  const originalFetch = globalThis.fetch;
  try {
    resetDeliveryLocationsCache();
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          provider: "steadfast",
          total_areas: 2,
          districts: [{ name: "Dhaka", areas: ["Dhanmondi", "Mirpur"] }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const first = await getPublicDeliveryLocations();
    const second = await getPublicDeliveryLocations();
    assert.equal(calls, 1);
    assert.equal(first.totalAreas, 2);
    assert.deepEqual(second.districts[0]?.areas, ["Dhanmondi", "Mirpur"]);

    // Network failure MUST NOT throw (checkout never blocks)
    resetDeliveryLocationsCache();
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;

    const fallback = await getPublicDeliveryLocations();
    assert.deepEqual(fallback.districts, []);
    assert.equal(fallback.totalAreas, 0);
  } finally {
    globalThis.fetch = originalFetch;
    resetDeliveryLocationsCache();
  }
});
