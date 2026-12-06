import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildStoreCanonicalUrl,
  clearCustomHostCache,
  extractStoreSubpath,
  isKnownMainHost,
  normalizeRequestHost,
  resolveCustomHost,
  rewritePathForCustomHost,
} from "../lib/dropshipper-storefront/custom-host";

describe("Phase 14: Custom domain host routing helpers", () => {
  it("normalizes hosts and distinguishes main hosts from partner custom hosts", () => {
    assert.equal(normalizeRequestHost("Shop.MyBrand.com:443"), "shop.mybrand.com");
    assert.equal(normalizeRequestHost("shop.mybrand.com., proxy.local"), "shop.mybrand.com");
    assert.equal(isKnownMainHost("localhost:3000"), true);
    assert.equal(isKnownMainHost("implesiamart.com"), true);
    assert.equal(isKnownMainHost("staging.implesiamart.com"), true);
    assert.equal(isKnownMainHost("shop.mybrand.com"), false);
    assert.equal(isKnownMainHost("mybrand.com.bd"), false);
  });

  it("rewrites custom host paths cleanly and passes through /api and /sitemap.xml", () => {
    assert.deepEqual(rewritePathForCustomHost("/", "gadget-hub"), {
      kind: "rewrite",
      target: "/s/gadget-hub",
    });
    assert.deepEqual(rewritePathForCustomHost("/products/earbuds", "gadget-hub"), {
      kind: "rewrite",
      target: "/s/gadget-hub/products/earbuds",
    });
    assert.deepEqual(rewritePathForCustomHost("/checkout", "gadget-hub"), {
      kind: "rewrite",
      target: "/s/gadget-hub/checkout",
    });
    assert.deepEqual(rewritePathForCustomHost("/api/proxy/public/stores/gadget-hub", "gadget-hub"), {
      kind: "passthrough",
      target: "/api/proxy/public/stores/gadget-hub",
    });
    assert.deepEqual(rewritePathForCustomHost("/sitemap.xml", "gadget-hub"), {
      kind: "passthrough",
      target: "/sitemap.xml",
    });
    assert.deepEqual(rewritePathForCustomHost("/s/gadget-hub/order-status", "gadget-hub"), {
      kind: "redirect",
      target: "/order-status",
    });
    assert.deepEqual(rewritePathForCustomHost("/s/gadget-hub", "gadget-hub"), {
      kind: "redirect",
      target: "/",
    });
  });

  it("resolves custom hosts via API and caches results briefly", async () => {
    clearCustomHostCache();
    let calls = 0;
    const fakeFetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          host: "shop.acme.com",
          slug: "acme-shop",
          status: "active",
          fallback_path: "/s/acme-shop",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const first = await resolveCustomHost("shop.acme.com", fakeFetch);
    const second = await resolveCustomHost("shop.acme.com", fakeFetch);
    assert.equal(first?.slug, "acme-shop");
    assert.equal(second?.status, "active");
    assert.equal(calls, 1);
  });

  it("builds canonical URLs preferring primary custom domain and extracts store subpaths", () => {
    assert.equal(
      buildStoreCanonicalUrl("acme", "shop.acme.com", null, "https://implesiamart.com"),
      "https://shop.acme.com",
    );
    assert.equal(
      buildStoreCanonicalUrl("acme", null, null, "https://implesiamart.com"),
      "https://implesiamart.com/s/acme",
    );
    assert.equal(extractStoreSubpath("acme", "/s/acme/products/phone"), "/products/phone");
    assert.equal(extractStoreSubpath("acme", "/s/acme"), "");
  });
});
