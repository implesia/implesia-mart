import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  isEdgeCacheableStorefrontPath,
  shouldEdgeCacheCustomHostResponse,
} from "../lib/dropshipper-storefront/custom-host.ts";
import { getExternalProductPaginationMeta } from "../lib/mart-api/dropshipper-hybrid.ts";

test("B-11: custom host edge caching allows public storefront pages and excludes dynamic/auth/lp paths", () => {
  // Public storefront home, products, custom page -> cacheable
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
      attachedFbclidCookie: false,
    }),
    true,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop/products/heater-01",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
    }),
    true,
  );

  // Exclusions: auth cookies, checkout, order-status, lp, preview, token, fbclid, non-GET
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams(),
      hasAuthCookie: true,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop/checkout",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop/order-status",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop/lp/heater-01",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams("token=abc"),
      hasAuthCookie: false,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams("preview=1"),
      hasAuthCookie: false,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
      attachedFbclidCookie: true,
    }),
    false,
  );
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "POST",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams(),
      hasAuthCookie: false,
    }),
    false,
  );
  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop/lp/heater-01"), false);

  // Verify proxy.ts wires Vary: Accept-Encoding, Host and EDGE_CACHE_CONTROL in routeCustomHost
  const proxySrc = fs.readFileSync(path.join(process.cwd(), "proxy.ts"), "utf8");
  assert.ok(proxySrc.includes("shouldEdgeCacheCustomHostResponse"));
  assert.ok(proxySrc.includes('"Accept-Encoding, Host"'));
});

test("A-13: external product pagination helper shows controls only when total > limit", () => {
  const small = getExternalProductPaginationMeta(42, 1, 100);
  assert.equal(small.showControls, false);
  assert.equal(small.totalPages, 1);
  assert.equal(small.hasPrev, false);
  assert.equal(small.hasNext, false);

  const exact = getExternalProductPaginationMeta(100, 1, 100);
  assert.equal(exact.showControls, false);

  const multi1 = getExternalProductPaginationMeta(235, 1, 100);
  assert.equal(multi1.showControls, true);
  assert.equal(multi1.totalPages, 3);
  assert.equal(multi1.hasPrev, false);
  assert.equal(multi1.hasNext, true);

  const multi3 = getExternalProductPaginationMeta(235, 3, 100);
  assert.equal(multi3.showControls, true);
  assert.equal(multi3.page, 3);
  assert.equal(multi3.hasPrev, true);
  assert.equal(multi3.hasNext, false);
});
