import assert from "node:assert/strict";
import test from "node:test";

import {
  buildStoreThemeCssVars,
  DEFAULT_STORE_THEME,
  isValidGa4MeasurementId,
  isValidGtmId,
  isValidMetaPixelId,
  isValidSiteVerification,
  isValidTikTokPixelId,
  readStoreCart,
  removeStoreCartItem,
  sanitizeStoreTrackingIds,
  storeCartStorageKey,
  storeCartTotals,
  updateStoreCartQuantity,
  upsertStoreCartItem,
  writeStoreCart,
  type CartStorageLike,
} from "../lib/dropshipper-storefront/theme";

function createMemoryStorage(): CartStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test("tracking ID validators accept valid IDs and strictly reject XSS payloads", () => {
  assert.equal(isValidMetaPixelId("123456789012345"), true);
  assert.equal(isValidMetaPixelId("12345"), false);
  assert.equal(isValidMetaPixelId("<script>alert(1)</script>"), false);

  assert.equal(isValidGtmId("GTM-ABCD123"), true);
  assert.equal(isValidGtmId("gtm-abcd123"), false);
  assert.equal(isValidGtmId("GTM-1234<img src=x>"), false);

  assert.equal(isValidGa4MeasurementId("G-9X8Y7Z6W5V"), true);
  assert.equal(isValidGa4MeasurementId("UA-123456-1"), false);

  assert.equal(isValidTikTokPixelId("C1A2B3D4E5F6G7H8"), true);
  assert.equal(isValidTikTokPixelId("short"), false);

  assert.equal(isValidSiteVerification("google-site-verify_token.1234"), true);
  assert.equal(isValidSiteVerification("<meta name=x>"), false);

  const sanitized = sanitizeStoreTrackingIds({
    meta_pixel_id: " 987654321098765 ",
    gtm_id: "GTM-TEST999",
    ga4_measurement_id: "invalid<script>",
    tiktok_pixel_id: "TIKTOK123456",
  });
  assert.deepEqual(sanitized, {
    metaPixelId: "987654321098765",
    gtmId: "GTM-TEST999",
    ga4MeasurementId: null,
    tiktokPixelId: "TIKTOK123456",
  });
});

test("buildStoreThemeCssVars maps valid hex codes and falls back safely on invalid values", () => {
  const vars = buildStoreThemeCssVars({
    primary_color: "#FF5500",
    secondary_color: "#111827",
    accent_color: "not-a-color",
    button_color: "#059669",
    button_text_color: "#FFFFFF",
    header_bg: "javascript:alert(1)",
    background_color: "#FFFBEB",
  });

  assert.equal(vars["--ds-primary"], "#FF5500");
  assert.equal(vars["--ds-secondary"], "#111827");
  assert.equal(vars["--ds-accent"], DEFAULT_STORE_THEME.accent_color);
  assert.equal(vars["--ds-btn"], "#059669");
  assert.equal(vars["--ds-btn-text"], "#FFFFFF");
  assert.equal(vars["--ds-header-bg"], DEFAULT_STORE_THEME.header_bg);
  assert.equal(vars["--ds-bg"], "#FFFBEB");
});

test("store-scoped cart isolates items by slug and computes totals accurately", () => {
  const storage = createMemoryStorage();

  assert.equal(storeCartStorageKey("Alpha-Gadgets"), "implesia.ds.cart.alpha-gadgets");
  assert.equal(storeCartStorageKey("Beta Fashion"), "implesia.ds.cart.betafashion");

  let alphaItems = upsertStoreCartItem([], {
    productId: "prod-1",
    variantId: null,
    slug: "smart-watch",
    title: "Smart Watch",
    variantLabel: null,
    imageSrc: "/media/watch.jpg",
    unitPrice: 1500,
    maxStock: 5,
    quantity: 2,
  });
  writeStoreCart("alpha-shop", alphaItems, storage);

  const betaItems = upsertStoreCartItem([], {
    productId: "prod-2",
    variantId: "var-red",
    slug: "earbuds",
    title: "Earbuds",
    variantLabel: "Red",
    imageSrc: "/media/buds.jpg",
    unitPrice: 900,
    maxStock: 10,
    quantity: 1,
  });
  writeStoreCart("beta-shop", betaItems, storage);

  // Verify complete isolation between stores
  assert.equal(readStoreCart("alpha-shop", storage).length, 1);
  assert.equal(readStoreCart("alpha-shop", storage)[0]?.productId, "prod-1");
  assert.equal(readStoreCart("beta-shop", storage).length, 1);
  assert.equal(readStoreCart("beta-shop", storage)[0]?.productId, "prod-2");
  assert.equal(readStoreCart("gamma-shop", storage).length, 0);

  // Update quantity respects maxStock cap
  alphaItems = updateStoreCartQuantity(alphaItems, "prod-1", null, 99);
  assert.equal(alphaItems[0]?.quantity, 5);
  assert.deepEqual(storeCartTotals(alphaItems), { itemCount: 5, subtotal: 7500 });

  // Remove item clears cart cleanly
  alphaItems = removeStoreCartItem(alphaItems, "prod-1", null);
  writeStoreCart("alpha-shop", alphaItems, storage);
  assert.equal(readStoreCart("alpha-shop", storage).length, 0);
  // Beta shop remains untouched
  assert.equal(readStoreCart("beta-shop", storage).length, 1);
});
