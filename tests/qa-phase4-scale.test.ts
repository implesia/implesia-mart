import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  STORE_ROUTING_MAX_ENTRIES,
  buildStoreCanonicalUrl,
  clearStoreRoutingCache,
  computeMainHostStoreRedirect,
  getStoreRoutingCacheSize,
  isEdgeCacheableStorefrontPath,
  resolveStoreRouting,
} from "../lib/dropshipper-storefront/custom-host.ts";
import { createDebouncedSearchRunner } from "../lib/debounced-search.ts";
import { buildProductEdgeTag, buildStoreEdgeTag } from "../lib/edge-tags.ts";
import { getExternalProductPaginationMeta } from "../lib/mart-api/dropshipper-hybrid.ts";
import {
  parseRevalidateTagsBody,
  signRevalidatePayload,
  verifyRevalidateSignature,
} from "../lib/revalidate-auth.ts";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const DYNAMIC_REQUEST_API = /\b(?:headers|cookies|connection|draftMode|unstable_noStore|noStore)\s*\(/;

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSourceFiles(abs));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(abs);
  }
  return out;
}

test("B2: root not-found, root layout, and the cacheable /s tree do not call dynamic request APIs", () => {
  const dynamicStorefrontPrefixes = [
    "app/s/[slug]/checkout/",
    "app/s/[slug]/order-status/",
    "app/s/[slug]/warranty-claim/",
    "app/s/[slug]/lp/",
  ];
  const storefrontFiles = listSourceFiles(path.join(ROOT, "app/s/[slug]"))
    .map((abs) => path.relative(ROOT, abs).split(path.sep).join("/"))
    .filter((rel) => !dynamicStorefrontPrefixes.some((prefix) => rel.startsWith(prefix)));
  const guarded = ["app/not-found.tsx", "app/layout.tsx", ...storefrontFiles];

  for (const rel of guarded) {
    const src = read(rel);
    assert.ok(!src.includes("next/headers"), `${rel} must not import next/headers`);
    assert.ok(!src.includes('from "next/server"'), `${rel} must not import next/server`);
    assert.ok(!DYNAMIC_REQUEST_API.test(src), `${rel} must not call a dynamic request API`);
  }

  const notFoundSrc = read("app/not-found.tsx");
  assert.ok(notFoundSrc.startsWith('"use client"'), "root not-found must be a client component");
  assert.ok(notFoundSrc.includes("usePathname("), "root not-found must read the path with usePathname()");
  assert.ok(
    notFoundSrc.includes('path.startsWith("/products/")'),
    "missing retail products keep the /products/ 404",
  );
  assert.ok(
    notFoundSrc.includes("এই পণ্যটি এখন আর পাওয়া যাচ্ছে না"),
    "missing retail products keep the product 404 message",
  );
});

test("B2/B4: cacheable storefront routes export revalidate=300, no force-dynamic, no headers()/cookies(), and root layout has no connection()", () => {
  const rootLayoutSrc = read("app/layout.tsx");
  assert.ok(!/\bconnection\s*\(/.test(rootLayoutSrc), "app/layout.tsx must not call connection()");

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

test("B2/S4: proxy.ts sets no edge-cache headers, avoids request-header overrides on cacheable storefront routes, and keeps _fbc cookie", () => {
  const proxySrc = read("proxy.ts");
  assert.ok(!proxySrc.includes("EDGE_CACHE_CONTROL"), "proxy.ts must not set EDGE_CACHE_CONTROL");
  assert.ok(!proxySrc.includes("s-maxage=60"), "proxy.ts must not set public s-maxage");
  assert.ok(proxySrc.includes("NextResponse.next()"), "proxy.ts must return plain NextResponse.next() on cacheable storefront paths");
  assert.ok(proxySrc.includes("NextResponse.rewrite(rewriteUrl)"), "proxy.ts must return plain NextResponse.rewrite(rewriteUrl) on cacheable custom-host rewrites");
  assert.ok(proxySrc.includes("resolveStoreRouting"), "proxy.ts must perform pre-cache store routing redirects");
  assert.ok(proxySrc.includes("/api/internal/revalidate"), "proxy.ts must pass through /api/internal/revalidate on custom hosts");
  assert.ok(proxySrc.includes('response.cookies.set("_fbc"'), "proxy.ts must keep _fbc cookie attachment");

  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop"), true);
  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop/products/heater"), true);
  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop/checkout"), false);
  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop/order-status"), false);
  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop/warranty-claim"), false);
  assert.equal(isEdgeCacheableStorefrontPath("/s/qa-test-shop/lp/heater"), false);
  assert.equal(
    isEdgeCacheableStorefrontPath("/s/qa-test-shop", new URLSearchParams("token=abc")),
    false,
  );
  assert.equal(
    isEdgeCacheableStorefrontPath("/s/qa-test-shop", new URLSearchParams("preview=1")),
    false,
  );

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

test("F1/B4: public-stores fetches use safe <=200-char edge tag builders while checkout/quote/tracking stay no-store", () => {
  const src = read("lib/mart-api/public-stores.ts");
  assert.ok(src.includes("buildStoreEdgeTag(normalized)"), "store/products/reviews must use buildStoreEdgeTag");
  assert.ok(
    src.includes("buildProductEdgeTag(normalizedStore, normalizedProduct)"),
    "product detail must use buildProductEdgeTag",
  );
  assert.ok(src.includes("/draft-preview?token="), "draft preview exists");
  assert.ok(src.includes("/order-tracking"), "order tracking exists");
  const draftIdx = src.indexOf("getPublicStoreDraftPreview");
  const trackIdx = src.indexOf("lookupPublicStoreOrderTracking");
  assert.ok(src.slice(draftIdx, draftIdx + 500).includes('cache: "no-store"'));
  assert.ok(src.slice(trackIdx, trackIdx + 600).includes('cache: "no-store"'));
  assert.ok(
    src.includes("revalidate: 0"),
    "Workers storefront reads must not persist published JSON in isolate memory",
  );
  assert.ok(
    src.includes('cache: "no-store"'),
    "Workers refill must bypass the Cloudflare subrequest cache",
  );
  assert.ok(
    src.includes("STOREFRONT_PAGE_REVALIDATE_SECONDS"),
    "Node data cache stays aligned with the 300s page ISR",
  );

  // F1: 249-char product tag matches backend SHA-1[:16] rule and fits <=200 chars
  const longStore = "s".repeat(80);
  const longProduct = "p".repeat(160);
  const expectedHash = createHash("sha1").update(longProduct, "utf8").digest("hex").slice(0, 16);
  const built = buildProductEdgeTag(longStore, longProduct);
  assert.ok(built.length <= 200, `expected <=200 chars, got ${built.length}`);
  assert.equal(built, `product:${longStore}:h:${expectedHash}`);
  assert.equal(buildStoreEdgeTag("qa-test-shop"), "store:qa-test-shop");
  assert.equal(buildProductEdgeTag("demo-shop", "heater-1"), "product:demo-shop:heater-1");
});

test("F1/F4/B4: revalidate auth, tolerant tag parsing (drops bad tags), and honest sync loop", () => {
  const secret = "test-revalidate-secret-value";
  const nowMs = 1_700_000_000_000;
  const ts = String(Math.floor(nowMs / 1000));
  const body = JSON.stringify({ tags: ["store:qa-test-shop", "product:qa-test-shop:heater"] });
  const sig = signRevalidatePayload(secret, ts, body);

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

  const badSig = verifyRevalidateSignature({
    secret,
    timestampHeader: ts,
    signatureHeader: "deadbeef".repeat(8),
    rawBody: body,
    nowMs,
  });
  assert.equal(badSig.ok, false);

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

  const tooMany = parseRevalidateTagsBody(
    JSON.stringify({ tags: Array.from({ length: 101 }, (_, i) => `store:s-${i}`) }),
  );
  assert.equal(tooMany.ok, false);

  const okTags = parseRevalidateTagsBody(body);
  assert.deepEqual(okTags, {
    ok: true,
    tags: ["store:qa-test-shop", "product:qa-test-shop:heater"],
    rejected: [],
  });

  // F1: batch containing one over-long/bad tag still accepts & purges valid tags
  const overlong = `product:${"s".repeat(80)}:${"p".repeat(160)}`;
  const mixed = parseRevalidateTagsBody(
    JSON.stringify({ tags: ["store:good-1", overlong, "", "store:good-2"] }),
  );
  assert.deepEqual(mixed, {
    ok: true,
    tags: ["store:good-1", "store:good-2"],
    rejected: [overlong, ""],
  });

  // F1: 249-char product tag built via buildProductEdgeTag is accepted by parser
  const safeLongTag = buildProductEdgeTag("s".repeat(80), "p".repeat(160));
  const parsedSafe = parseRevalidateTagsBody(JSON.stringify({ tags: [safeLongTag] }));
  assert.deepEqual(parsedSafe, { ok: true, tags: [safeLongTag], rejected: [] });

  // F4: Route handler uses simple loop with { expire: 0 } and returns rejected list on 200
  const routeSrc = read("app/api/internal/revalidate/route.ts");
  assert.ok(routeSrc.includes("revalidateTag(tag, { expire: 0 })"), "route must use { expire: 0 }");
  assert.ok(!routeSrc.includes("revalidateTagsWithConcurrency"), "fake concurrency helper must be removed");
  assert.ok(routeSrc.includes("rejected: parsed.rejected"), "route must report rejected tags");
});

test("S3/F2/F5: resolveStoreRouting calls /routing, negative-caches 404 for 60s, and guards same-slug/path loops", async () => {
  clearStoreRoutingCache();
  const requestedUrls: string[] = [];
  const fakeFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/unknown-shop/routing")) {
      return new Response(JSON.stringify({ detail: "Store not found" }), { status: 404 });
    }
    if (url.includes("/old-shop/routing")) {
      return new Response(
        JSON.stringify({
          slug: "old-shop",
          canonical_slug: "new-shop",
          redirect_slug: "new-shop",
          primary_custom_domain: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({
        slug: "custom-shop",
        canonical_slug: "custom-shop",
        redirect_slug: null,
        primary_custom_domain: "shop.example.com",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  const r1 = await resolveStoreRouting("old-shop", fakeFetch);
  const r2 = await resolveStoreRouting("old-shop", fakeFetch);
  assert.equal(requestedUrls.length, 1, "second call within 60s must hit in-memory cache");
  assert.ok(requestedUrls[0].endsWith("/api/v1/public/stores/old-shop/routing"));
  assert.equal(r1?.redirectSlug, "new-shop");
  assert.deepEqual(r1, r2);

  // F5: 404 from /routing is negative-cached for 60s
  const miss1 = await resolveStoreRouting("unknown-shop", fakeFetch);
  const miss2 = await resolveStoreRouting("unknown-shop", fakeFetch);
  assert.equal(miss1, null);
  assert.equal(miss2, null);
  assert.equal(
    requestedUrls.filter((u) => u.includes("/unknown-shop/routing")).length,
    1,
    "404 routing lookup must be negative-cached for 60s",
  );

  // Rename redirect
  assert.equal(
    computeMainHostStoreRedirect({
      slug: "old-shop",
      pathname: "/s/old-shop/products",
      search: "?sort=new",
      routing: r1,
    }),
    "/s/new-shop/products?sort=new",
  );

  // Custom-domain redirect
  const custom = await resolveStoreRouting("custom-shop", fakeFetch);
  assert.equal(
    computeMainHostStoreRedirect({
      slug: "custom-shop",
      pathname: "/s/custom-shop/about",
      search: "",
      routing: custom,
    }),
    "https://shop.example.com/about",
  );

  // Loop guard: A -> A never redirects
  assert.equal(
    computeMainHostStoreRedirect({
      slug: "loop-shop",
      pathname: "/s/loop-shop",
      search: "",
      routing: {
        canonicalSlug: "loop-shop",
        redirectSlug: "loop-shop",
        primaryCustomDomain: null,
      },
    }),
    null,
  );

  // F5: unused __sr query param logic removed
  const customHostSrc = read("lib/dropshipper-storefront/custom-host.ts");
  assert.ok(!customHostSrc.includes("__sr"), "unused __sr param should be removed");
});

test("A3/S4/F5: external product pagination preserves all A-13 assertions, single-product edit fetch, and debounced-search wiring", () => {
  const small = getExternalProductPaginationMeta(42, 1, 100);
  assert.equal(small.showControls, false);
  assert.equal(small.hasPrev, false);
  assert.equal(small.hasNext, false);

  const exact100 = getExternalProductPaginationMeta(100, 1, 100);
  assert.equal(exact100.showControls, false);
  assert.equal(exact100.totalPages, 1);
  assert.equal(exact100.hasPrev, false);
  assert.equal(exact100.hasNext, false);

  const page1 = getExternalProductPaginationMeta(235, 1, 100);
  assert.equal(page1.showControls, true);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.hasPrev, false);
  assert.equal(page1.hasNext, true);

  const page3 = getExternalProductPaginationMeta(235, 3, 100);
  assert.equal(page3.showControls, true);
  assert.equal(page3.page, 3);
  assert.equal(page3.hasPrev, true);
  assert.equal(page3.hasNext, false);

  const clamped = getExternalProductPaginationMeta(235, 9, 100);
  assert.equal(clamped.page, 3);
  assert.equal(clamped.hasPrev, true);
  assert.equal(clamped.hasNext, false);

  const editPageSrc = read("app/dropshipper/products/new/page.tsx");
  assert.ok(editPageSrc.includes("getExternalProduct(targetId)"), "edit mode must fetch by ID");

  const listPageSrc = read("app/dropshipper/products/page.tsx");
  assert.ok(
    listPageSrc.includes("createDebouncedSearchRunner"),
    "products page must use shared createDebouncedSearchRunner",
  );
  assert.ok(listPageSrc.includes("delayMs: 350"), "products page must debounce search input by 350ms");

  const hybridApiSrc = read("lib/mart-api/dropshipper-hybrid.ts");
  assert.ok(hybridApiSrc.includes("for (let p = 2; p <= totalPages; p += 1)"), "picker listExternalProducts must page past 100");
});

test("S5/F5: shared createDebouncedSearchRunner fires one request on rapid typing and ignores stale out-of-order responses", async () => {
  const calls: string[] = [];
  const received: string[] = [];
  const runner = createDebouncedSearchRunner<string, string>({
    delayMs: 30,
    fetcher: async (q) => {
      calls.push(q);
      return `res:${q}`;
    },
    onSuccess: (res) => received.push(res),
  });

  runner.schedule("h");
  runner.schedule("he");
  runner.schedule("hea");
  runner.schedule("heater");
  await new Promise((r) => setTimeout(r, 70));
  assert.deepEqual(calls, ["heater"]);
  assert.deepEqual(received, ["res:heater"]);

  const results: string[] = [];
  const signals: AbortSignal[] = [];
  let resolveFirst!: (val: string) => void;
  let resolveSecond!: (val: string) => void;

  const raceRunner = createDebouncedSearchRunner<string, string>({
    delayMs: 0,
    fetcher: (q, signal) => {
      signals.push(signal);
      return new Promise<string>((resolve) => {
        if (q === "old") resolveFirst = resolve;
        else resolveSecond = resolve;
      });
    },
    onSuccess: (val) => results.push(val),
  });

  raceRunner.schedule("old", true);
  raceRunner.schedule("new", true);
  assert.equal(signals[0].aborted, true, "first request must be aborted when second starts");
  resolveSecond("fresh-new");
  await new Promise((r) => setTimeout(r, 10));
  resolveFirst("stale-old");
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(results, ["fresh-new"]);
});

test("G3: /routing in-memory cache is capped at 1000 entries, evicts oldest-first, and prunes expired entries", async () => {
  clearStoreRoutingCache();
  assert.equal(STORE_ROUTING_MAX_ENTRIES, 1000);

  const fetchedSlugs: string[] = [];
  const baseNow = 1_700_000_000_000;
  const mockFetch = async (input: string | URL | Request): Promise<Response> => {
    const url = String(input);
    const match = url.match(/\/stores\/([^/]+)\/routing$/);
    const slug = match ? decodeURIComponent(match[1]) : "unknown";
    fetchedSlugs.push(slug);
    return new Response(
      JSON.stringify({ canonical_slug: slug, primary_custom_domain: null }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };

  // Insert 1005 distinct slugs -> cache must remain <= 1000 and oldest 5 evicted
  for (let i = 0; i < 1005; i += 1) {
    const res = await resolveStoreRouting(
      `slug-${i}`,
      mockFetch as typeof fetch,
      baseNow + i,
    );
    assert.equal(res?.canonicalSlug, `slug-${i}`);
  }
  assert.equal(getStoreRoutingCacheSize(), 1000);
  assert.equal(fetchedSlugs.length, 1005);

  // Recent slug-1004 is still cached (no new fetch)
  await resolveStoreRouting("slug-1004", mockFetch as typeof fetch, baseNow + 2_000);
  assert.equal(fetchedSlugs.length, 1005, "recent slug must still be cached");

  // Oldest slug-0 was evicted (triggers a new fetch) and keeps size <= 1000
  await resolveStoreRouting("slug-0", mockFetch as typeof fetch, baseNow + 2_000);
  assert.equal(fetchedSlugs.length, 1006, "oldest slug-0 must have been evicted");
  assert.equal(getStoreRoutingCacheSize(), 1000);

  // After TTL (> 60s), expired entries are not returned and are opportunistically pruned on write
  const expiredRes = await resolveStoreRouting(
    "slug-1004",
    mockFetch as typeof fetch,
    baseNow + 65_000,
  );
  assert.equal(expiredRes?.canonicalSlug, "slug-1004");
  assert.equal(fetchedSlugs.length, 1007, "expired entry must trigger a fresh fetch");
  assert.equal(
    getStoreRoutingCacheSize(),
    1,
    "opportunistic pruning on write must drop all previously expired entries",
  );
  clearStoreRoutingCache();
});

test("G4: shared edge-tag test vector matches backend exactly (249-char, store >80, mixed case, Bengali, non-BMP emoji)", () => {
  // Must stay byte-for-byte identical to test_g4_shared_edge_tag_test_vector in implesia-mart-backend.
  const sharedVector: Array<["store" | "product", string, string, string]> = [
    ["product", "Demo-Shop", "Heater-1", "product:demo-shop:Heater-1"],
    ["product", "s".repeat(80), "p".repeat(160), `product:${"s".repeat(80)}:h:84df74942c731045`],
    ["product", "x".repeat(85), "y".repeat(120), "product:h:309d21ed65c4b079:h:24c4850aaa7a3f04"],
    ["product", "MixedCase-Shop", "Winter-Jacket-2026", "product:mixedcase-shop:Winter-Jacket-2026"],
    ["product", "bangla-shop", `রুম-হিটার-${"ক".repeat(190)}`, "product:bangla-shop:h:385101be94e8b032"],
    // Non-BMP emoji: 180 code points -> total 199 code points <= 200 (not hashed; parity with Python len())
    ["product", "emoji-shop", "🔥".repeat(180), `product:emoji-shop:${"🔥".repeat(180)}`],
    // Non-BMP emoji: 190 code points -> total 209 code points > 200 (hashed)
    ["product", "emoji-shop", "🔥".repeat(190), "product:emoji-shop:h:bfce0f4da6e01eae"],
    ["store", "My-Shop", "", "store:my-shop"],
    ["store", "z".repeat(205), "", "store:h:a666c3c6bf3753e1"],
  ];

  for (const [kind, storeSlug, productSlug, expected] of sharedVector) {
    const actual =
      kind === "store"
        ? buildStoreEdgeTag(storeSlug)
        : buildProductEdgeTag(storeSlug, productSlug);
    assert.equal(actual, expected);
    assert.ok([...actual].length <= 200, `tag exceeded 200 code points: ${actual}`);
  }
});



