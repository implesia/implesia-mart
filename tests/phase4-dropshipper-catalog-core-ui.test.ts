import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  computeCatalogProfitSummary,
  formatCatalogWarrantySummary,
} from "../lib/dropshipper/catalog-profit";

const ROOT = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Phase 4: computeCatalogProfitSummary calculates net profit, margin %, and risk flags", () => {
  const healthy = computeCatalogProfitSummary({
    sellingPrice: 2000,
    wholesalePrice: 1200,
    estimatedFees: 100,
  });
  assert.equal(healthy.netProfit, 700);
  assert.equal(healthy.marginPercent, 35);
  assert.equal(healthy.isLoss, false);
  assert.equal(healthy.isLowMargin, false);

  const thin = computeCatalogProfitSummary({
    sellingPrice: 1350,
    wholesalePrice: 1200,
    estimatedFees: 100,
  });
  assert.equal(thin.netProfit, 50);
  assert.equal(thin.isLoss, false);
  assert.equal(thin.isLowMargin, true);

  const loss = computeCatalogProfitSummary({
    sellingPrice: 1250,
    wholesalePrice: 1200,
    estimatedFees: 100,
  });
  assert.equal(loss.netProfit, -50);
  assert.equal(loss.isLoss, true);
});

test("Phase 4: formatCatalogWarrantySummary formats EN and BN labels cleanly", () => {
  assert.equal(
    formatCatalogWarrantySummary({ warrantyMonths: 6, warrantyType: "replacement", locale: "en" }),
    "6-Month Replacement Warranty",
  );
  assert.equal(
    formatCatalogWarrantySummary({ warrantyMonths: 6, warrantyType: "replacement", locale: "bn" }),
    "6 মাসের রিপ্লেসমেন্ট ওয়ারেন্টি",
  );
  assert.equal(
    formatCatalogWarrantySummary({ warrantyMonths: 0, warrantyType: "none", locale: "en" }),
    "No Warranty",
  );
  assert.equal(
    formatCatalogWarrantySummary({ warrantyMonths: 0, warrantyType: "none", locale: "bn" }),
    "ওয়ারেন্টি নেই",
  );
});

test("Phase 4: catalog uses 4-5 column grid, opens AddToStoreModal, and links to detail page", () => {
  const catalog = read("app/dropshipper/catalog/page.tsx");
  assert.ok(catalog.includes("lg:grid-cols-4 xl:grid-cols-5"));
  assert.ok(catalog.includes("<AddToStoreModal"));
  assert.ok(catalog.includes("/dropshipper/catalog/${encodeURIComponent(product.id)}"));
  assert.equal(catalog.includes("Copy Copy"), false);
});

test("Phase 4: catalog detail page and core pages use full-width responsive layouts", () => {
  const detail = read("app/dropshipper/catalog/[id]/page.tsx");
  assert.ok(detail.includes("getDropshipperCatalogProduct"));
  assert.ok(detail.includes("<AddToStoreModal"));

  const products = read("app/dropshipper/products/page.tsx");
  assert.ok(products.includes('tx("Wholesale Price")'));
  assert.ok(products.includes("/dropshipper/catalog/${encodeURIComponent(row.catalogProductId)}"));

  const newProduct = read("app/dropshipper/products/new/page.tsx");
  assert.ok(newProduct.includes("lg:grid-cols-12"));
  assert.ok(newProduct.includes("lg:col-span-4"));
  assert.equal(newProduct.includes("max-w-3xl"), false);

  const newOrder = read("app/dropshipper/orders/new/page.tsx");
  assert.ok(newOrder.includes("lg:grid-cols-12"));
  assert.ok(newOrder.includes("lg:col-span-8"));
  assert.ok(newOrder.includes("lg:col-span-4"));
});
