import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isEdgeCacheableStorefrontPath } from "../lib/dropshipper-storefront/custom-host";

describe("Phase 15: Storefront edge-caching safety invariants", () => {
  it("allows caching on public storefront home, products, and content pages", () => {
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop"), true);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/"), true);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/products"), true);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/products/earbuds-pro"), true);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/p/eid-sale"), true);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/about"), true);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/contact"), true);
  });

  it("never caches checkout, order-status, warranty-claim, cart, previews, or tokenized URLs", () => {
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/checkout"), false);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/order-status"), false);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/warranty-claim"), false);
    assert.equal(isEdgeCacheableStorefrontPath("/s/my-shop/cart"), false);
    assert.equal(isEdgeCacheableStorefrontPath("/preview/store/my-shop"), false);
    assert.equal(isEdgeCacheableStorefrontPath("/dropshipper/storefront/customize"), false);
    assert.equal(
      isEdgeCacheableStorefrontPath("/s/my-shop", new URLSearchParams("preview=1")),
      false,
    );
    assert.equal(
      isEdgeCacheableStorefrontPath("/s/my-shop", new URLSearchParams("token=abc123")),
      false,
    );
  });
});
