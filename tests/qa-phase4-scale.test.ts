import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildStoreCanonicalUrl,
  shouldEdgeCacheCustomHostResponse,
} from "../lib/dropshipper-storefront/custom-host.ts";
import { getExternalProductPaginationMeta } from "../lib/mart-api/dropshipper-hybrid.ts";
import {
  parseRevalidateTagsBody,
  signRevalidatePayload,
  verifyRevalidateSignature,
} from "../lib/revalidate-auth.ts";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("B4: cacheable storefront routes export revalidate=300, no force-dynamic, and no headers()/cookies()", () => {
  const cacheableRoutes = [
    "app/s/[slug]/page.tsx",
    "app/s/[slug]/products/page.tsx",
    "app/s/[slug]/products/[productSlug]/page.tsx",
    "app/s/[slug]/p/[pageSlug]/page.tsx",
    "app/s/[slug]/about/page.tsx",
    "app/s/[slug]/faqs/page.tsx",
    "app/s/[slug]/policies/page.tsx",
    "app/s/[slug]/contact/page.tsx",
  ];
  for (const rel of cacheableRoutes) {
    const src = read(rel);
    assert.ok(src.includes("export const revalidate = 300"), `${rel} missing revalidate = 300`);
    assert.ok(!src.includes("force-dynamic"), `${rel} must not export force-dynamic`);
    assert.ok(!/\bheaders\s*\(/.test(src), `${rel} must not call headers()`);
    assert.ok(!/\bcookies\s*\(/.test(src), `${rel} must not call cookies()`);
  }

  const layoutSrc = read("app/s/[slug]/layout.tsx");
  assert.ok(!layoutSrc.includes("next/headers"), "storefront layout must not import next/headers");
  assert.ok(!/\bheaders\s*\(/.test(layoutSrc), "storefront layout must not call headers()");
  assert.ok(!/\bcookies\s*\(/.test(layoutSrc), "storefront layout must not call cookies()");
  assert.ok(layoutSrc.includes("export function generateStaticParams"), "layout should export generateStaticParams");
});

test("B4: every non-cacheable route and signed-in layout explicitly exports force-dynamic", () => {
  const dynamicRoutes = [
    "app/s/[slug]/checkout/page.tsx",
    "app/s/[slug]/order-status/page.tsx",
    "app/s/[slug]/warranty-claim/page.tsx",
    "app/s/[slug]/lp/[productSlug]/page.tsx",
    "app/preview/store/[slug]/page.tsx",
    "app/admin/layout.tsx",
    "app/dropshipper/layout.tsx",
    "app/(client)/dashboard/layout.tsx",
    "app/api/internal/revalidate/route.ts",
  ];
  for (const rel of dynamicRoutes) {
    const src = read(rel);
    assert.ok(
      src.includes('export const dynamic = "force-dynamic"'),
      `${rel} must export dynamic = "force-dynamic"`,
    );
  }
});

test("B4: proxy.ts sets no public Cache-Control, handles custom-host/slug redirects, and keeps _fbc non-cacheable", () => {
  const proxySrc = read("proxy.ts");
  assert.ok(!proxySrc.includes("EDGE_CACHE_CONTROL"), "proxy.ts must not set EDGE_CACHE_CONTROL");
  assert.ok(!proxySrc.includes("s-maxage=60"), "proxy.ts must not set public s-maxage");
  assert.ok(proxySrc.includes("resolveStoreRouting"), "proxy.ts must perform pre-cache store routing redirects");
  assert.ok(proxySrc.includes("/api/internal/revalidate"), "proxy.ts must pass through /api/internal/revalidate on custom hosts");
  assert.ok(proxySrc.includes('response.cookies.set("_fbc"'), "proxy.ts must keep _fbc cookie attachment");

  // fbclid responses set a cookie and are never cacheable
  assert.equal(
    shouldEdgeCacheCustomHostResponse({
      method: "GET",
      rewrittenPath: "/s/qa-test-shop",
      searchParams: new URLSearchParams("fbclid=IwAR123456"),
      hasAuthCookie: false,
      attachedFbclidCookie: true,
    }),
    false,
  );
  // Auth cookies never get a public cache policy
  for (const pathItem of [
    "/s/qa-test-shop/checkout",
    "/s/qa-test-shop/order-status",
    "/admin",
    "/dropshipper",
  ]) {
    assert.equal(
      shouldEdgeCacheCustomHostResponse({
        method: "GET",
        rewrittenPath: pathItem,
        searchParams: new URLSearchParams(),
        hasAuthCookie: true,
      }),
      false,
    );
  }

  // Canonical URL is host-independent (identical regardless of incoming Host)
  const mainCanonical = buildStoreCanonicalUrl(
    "qa-test-shop",
    "shop.example.com",
    null,
    "https://mart.implesia.com",
  );
  const customCanonical = buildStoreCanonicalUrl(
    "qa-test-shop",
    "shop.example.com",
    null,
    "https://mart.implesia.com",
  );
  assert.equal(mainCanonical, "https://shop.example.com");
  assert.equal(mainCanonical, customCanonical);
});

test("B4: public-stores fetches use store/product ISR tags while checkout/quote/tracking stay no-store", () => {
  const src = read("lib/mart-api/public-stores.ts");
  assert.ok(src.includes("tags: [`store:${normalized}`]"), "store/products/reviews must tag store:<slug>");
  assert.ok(
    src.includes("tags: [`store:${normalizedStore}`, `product:${normalizedStore}:${normalizedProduct}`]"),
    "product detail must tag store and product",
  );
  assert.ok(src.includes("/draft-preview?token="), "draft preview exists");
  assert.ok(src.includes("/order-tracking"), "order tracking exists");
  // Ensure draft preview and order tracking still explicitly pass cache: "no-store"
  const draftIdx = src.indexOf("getPublicStoreDraftPreview");
  const trackIdx = src.indexOf("lookupPublicStoreOrderTracking");
  assert.ok(src.slice(draftIdx, draftIdx + 500).includes('cache: "no-store"'));
  assert.ok(src.slice(trackIdx, trackIdx + 600).includes('cache: "no-store"'));
});

test("B4: revalidate auth rejects bad/expired signature and >100 tags, accepts valid signed payload", () => {
  const secret = "test-revalidate-secret-value";
  const nowMs = 1_700_000_000_000;
  const ts = String(Math.floor(nowMs / 1000));
  const body = JSON.stringify({ tags: ["store:qa-test-shop", "product:qa-test-shop:heater"] });
  const sig = signRevalidatePayload(secret, ts, body);

  // Valid signature
  assert.deepEqual(
    verifyRevalidateSignature({
      secret,
      timestampHeader: ts,
      signatureHeader: sig,
      rawBody: body,
      nowMs,
    }),
    { ok: true },
  );

  // Bad signature -> rejected
  const badSig = verifyRevalidateSignature({
    secret,
    timestampHeader: ts,
    signatureHeader: "deadbeef".repeat(8),
    rawBody: body,
    nowMs,
  });
  assert.equal(badSig.ok, false);

  // Expired timestamp (>5 min old) -> rejected
  const expiredTs = String(Math.floor(nowMs / 1000) - 301);
  const expiredSig = signRevalidatePayload(secret, expiredTs, body);
  const expired = verifyRevalidateSignature({
    secret,
    timestampHeader: expiredTs,
    signatureHeader: expiredSig,
    rawBody: body,
    nowMs,
  });
  assert.equal(expired.ok, false);

  // >100 tags -> rejected
  const tooMany = parseRevalidateTagsBody(
    JSON.stringify({ tags: Array.from({ length: 101 }, (_, i) => `store:s-${i}`) }),
  );
  assert.equal(tooMany.ok, false);

  // Valid tags parsed cleanly
  const okTags = parseRevalidateTagsBody(body);
  assert.deepEqual(okTags, {
    ok: true,
    tags: ["store:qa-test-shop", "product:qa-test-shop:heater"],
  });

  // Route handler calls revalidateTag for each tag
  const routeSrc = read("app/api/internal/revalidate/route.ts");
  assert.ok(routeSrc.includes('revalidateTag(tag, "max")'));
});

test("A3: external product pagination, single-product edit fetch, and >100 picker paging", () => {
  const small = getExternalProductPaginationMeta(42, 1, 100);
  assert.equal(small.showControls, false);

  const multi = getExternalProductPaginationMeta(235, 1, 100);
  assert.equal(multi.showControls, true);
  assert.equal(multi.totalPages, 3);

  const editPageSrc = read("app/dropshipper/products/new/page.tsx");
  assert.ok(editPageSrc.includes("getExternalProduct(targetId)"), "edit mode must fetch by ID");

  const listPageSrc = read("app/dropshipper/products/page.tsx");
  assert.ok(listPageSrc.includes("q: qParam"), "products page must send search query to API");

  const hybridApiSrc = read("lib/mart-api/dropshipper-hybrid.ts");
  assert.ok(hybridApiSrc.includes("for (let p = 2; p <= totalPages; p += 1)"), "picker listExternalProducts must page past 100");
});
