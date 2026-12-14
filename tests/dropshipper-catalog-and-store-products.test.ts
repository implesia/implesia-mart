import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  MAX_DROPSHIPPER_CATALOG_PAGE_SIZE,
  clampCatalogPageSize,
  validateStoreProductSellingPrice,
} from "../lib/dropshipper/store-product-helpers";
import { getDropshipperCatalog } from "../lib/mart-api/dropshipper";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test("clampCatalogPageSize enforces [1, 60] contract", () => {
  assert.equal(MAX_DROPSHIPPER_CATALOG_PAGE_SIZE, 60);
  assert.equal(clampCatalogPageSize(100), 60);
  assert.equal(clampCatalogPageSize(61), 60);
  assert.equal(clampCatalogPageSize(60), 60);
  assert.equal(clampCatalogPageSize(24), 24);
  assert.equal(clampCatalogPageSize(0), 1);
  assert.equal(clampCatalogPageSize(-10), 1);
  assert.equal(clampCatalogPageSize(12.9), 12);
  assert.equal(clampCatalogPageSize(undefined), undefined);
  assert.equal(clampCatalogPageSize(Number.NaN), undefined);
});

test("getDropshipperCatalog clamps pageSize > 60 to 60 in request URL", async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = "";

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    capturedUrl = String(input);
    return new Response(
      JSON.stringify({
        items: [],
        total: 0,
        page: 1,
        page_size: 60,
        pages: 0,
        categories: [],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    await getDropshipperCatalog({ page: 1, pageSize: 100, q: "kettle" });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.ok(capturedUrl.includes("/api/dropshipper/catalog"), capturedUrl);
  const qs = capturedUrl.split("?")[1] ?? "";
  const params = new URLSearchParams(qs);
  assert.equal(params.get("page_size"), "60");
  assert.equal(params.get("q"), "kettle");
});

test("no dropshipper UI caller requests catalog pageSize > 60", () => {
  const files = walkTsFiles(path.join(REPO_ROOT, "app", "dropshipper"));
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const callMatches = src.matchAll(
      /getDropshipperCatalog\s*\(\s*\{[\s\S]*?pageSize\s*:\s*(\d+)/g,
    );
    for (const match of callMatches) {
      const n = Number(match[1]);
      assert.ok(
        n <= MAX_DROPSHIPPER_CATALOG_PAGE_SIZE,
        `${path.relative(REPO_ROOT, file)} passes pageSize: ${n} (> 60)`,
      );
    }
    const rawMatches = src.matchAll(
      /\/api\/dropshipper\/catalog[^"'`\n]*page_size=(\d+)/g,
    );
    for (const match of rawMatches) {
      const n = Number(match[1]);
      assert.ok(
        n <= MAX_DROPSHIPPER_CATALOG_PAGE_SIZE,
        `${path.relative(REPO_ROOT, file)} passes page_size=${n} (> 60)`,
      );
    }
  }
});

test("validateStoreProductSellingPrice enforces base/min/max bounds", () => {
  // Below wholesale
  const belowWholesale = validateStoreProductSellingPrice({
    source: "implesia",
    rawValue: "450",
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
    locale: "en",
  });
  assert.equal(belowWholesale.valid, false);
  if (!belowWholesale.valid) {
    assert.match(belowWholesale.error, /wholesale/i);
  }

  // Above wholesale but below min_sell_price
  const belowMin = validateStoreProductSellingPrice({
    source: "implesia",
    rawValue: "520",
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.equal(belowMin.valid, false);
  if (!belowMin.valid) {
    assert.match(belowMin.error, /550/);
  }

  // Above max_sell_price
  const aboveMax = validateStoreProductSellingPrice({
    source: "implesia",
    rawValue: "1500",
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.equal(aboveMax.valid, false);
  if (!aboveMax.valid) {
    assert.match(aboveMax.error, /1200/);
  }

  // Non-integer / zero
  const decimal = validateStoreProductSellingPrice({
    source: "implesia",
    rawValue: "599.5",
    wholesalePrice: 500,
  });
  assert.equal(decimal.valid, false);

  const zero = validateStoreProductSellingPrice({
    source: "external",
    rawValue: "0",
    wholesalePrice: null,
  });
  assert.equal(zero.valid, false);

  // Valid Implesia price
  const validImplesia = validateStoreProductSellingPrice({
    source: "implesia",
    rawValue: "650",
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.deepEqual(validImplesia, {
    valid: true,
    normalizedPrice: 650,
    minPrice: 550,
  });

  // Valid External price
  const validExternal = validateStoreProductSellingPrice({
    source: "external",
    rawValue: "299",
    wholesalePrice: null,
  });
  assert.deepEqual(validExternal, {
    valid: true,
    normalizedPrice: 299,
    minPrice: 1,
  });
});

test("validateStoreProductSellingPrice localizes all 4 validation errors in bn and en", () => {
  const cases = [
    {
      name: "invalid whole number",
      input: {
        source: "implesia" as const,
        rawValue: "0",
        wholesalePrice: 500,
        minSellPrice: 550,
        maxSellPrice: 1200,
      },
      bnPattern: /সঠিক পূর্ণসংখ্যার মূল্য.*৳550/,
      enPattern: /Enter a valid whole number price.*৳550/,
    },
    {
      name: "below wholesale",
      input: {
        source: "implesia" as const,
        rawValue: "450",
        wholesalePrice: 500,
        minSellPrice: 550,
        maxSellPrice: 1200,
      },
      bnPattern: /পাইকারি মূল্যের.*৳500/,
      enPattern: /below wholesale price.*৳500/,
    },
    {
      name: "below min_sell_price",
      input: {
        source: "implesia" as const,
        rawValue: "520",
        wholesalePrice: 500,
        minSellPrice: 550,
        maxSellPrice: 1200,
      },
      bnPattern: /অন্তত ৳550 হতে হবে/,
      enPattern: /must be at least ৳550/,
    },
    {
      name: "above max_sell_price",
      input: {
        source: "implesia" as const,
        rawValue: "1500",
        wholesalePrice: 500,
        minSellPrice: 550,
        maxSellPrice: 1200,
      },
      bnPattern: /৳1200-এর বেশি হতে পারবে না/,
      enPattern: /cannot exceed ৳1200/,
    },
  ];

  for (const c of cases) {
    // Default locale is bn
    const bnDefault = validateStoreProductSellingPrice(c.input);
    assert.equal(bnDefault.valid, false, `${c.name} (default bn)`);
    if (!bnDefault.valid) {
      assert.match(bnDefault.error, c.bnPattern, `${c.name} (default bn)`);
    }

    const bnExplicit = validateStoreProductSellingPrice({ ...c.input, locale: "bn" });
    assert.equal(bnExplicit.valid, false, `${c.name} (explicit bn)`);
    if (!bnExplicit.valid) {
      assert.match(bnExplicit.error, c.bnPattern, `${c.name} (explicit bn)`);
    }

    const enRes = validateStoreProductSellingPrice({ ...c.input, locale: "en" });
    assert.equal(enRes.valid, false, `${c.name} (en)`);
    if (!enRes.valid) {
      assert.match(enRes.error, c.enPattern, `${c.name} (en)`);
    }
  }
});

test("preview store loader uses draft-preview endpoints and subpath route uses loadPreviewStoreProduct", () => {
  const loaderSrc = fs.readFileSync(
    path.join(REPO_ROOT, "app/preview/store/[slug]/_lib/load-preview-store.ts"),
    "utf8",
  );
  assert.match(loaderSrc, /getPublicStoreDraftPreviewProducts/);
  assert.match(loaderSrc, /getPublicStoreDraftPreviewProduct/);
  assert.match(loaderSrc, /export async function loadPreviewStoreProduct/);
  assert.match(loaderSrc, /\/api\/v1\/dropshipper\/store\/preview\/products/);

  const subpathSrc = fs.readFileSync(
    path.join(REPO_ROOT, "app/preview/store/[slug]/[...subpath]/page.tsx"),
    "utf8",
  );
  assert.match(subpathSrc, /loadPreviewStoreProduct/);
  assert.doesNotMatch(subpathSrc, /getPublicStoreProduct\(/);
});

test("My Store Products page exposes Publish/Unpublish toggle, inline price editing, and Store Publish controls", () => {
  const productsSrc = fs.readFileSync(
    path.join(REPO_ROOT, "app/dropshipper/products/page.tsx"),
    "utf8",
  );
  assert.match(productsSrc, /handleToggleActive/);
  assert.match(productsSrc, /handleSavePrice/);
  assert.match(productsSrc, /handlePublishStore/);
  assert.match(productsSrc, /validateStoreProductSellingPrice/);
  assert.match(productsSrc, /\/preview\/store\//);
});
