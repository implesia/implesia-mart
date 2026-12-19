import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { phraseBn, phraseEn } from "../lib/i18n/phrases";

const ROOT = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Phase 3: DropshipperShell main container is full-width without max-w-7xl", () => {
  const shell = read("app/dropshipper/_components/dropshipper-shell.tsx");
  assert.ok(
    shell.includes('<main className="w-full flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">'),
    "DropshipperShell <main> must use full-width responsive padding",
  );
  assert.equal(shell.includes("max-w-7xl"), false, "DropshipperShell must not cap content at max-w-7xl");
});

test("Phase 3: dropshipper subpages do not wrap main page content in narrow max-w-3xl/4xl", () => {
  const fullWidthPages = [
    "app/dropshipper/notifications/page.tsx",
    "app/dropshipper/products/new/page.tsx",
    "app/dropshipper/storefront/navigation/page.tsx",
    "app/dropshipper/storefront/seo/page.tsx",
  ];
  for (const rel of fullWidthPages) {
    const src = read(rel);
    assert.equal(
      /mx-auto\s+max-w-(3xl|4xl|5xl|6xl|7xl)/.test(src),
      false,
      `${rel} must not use a narrow mx-auto max-w-* page wrapper`,
    );
  }
});

test("Phase 3: catalog removes duplicate 'Copy Copy' label and localizes stock 'left'", () => {
  const catalog = read("app/dropshipper/catalog/page.tsx");
  assert.equal(catalog.includes("Copy Copy"), false, "Catalog must not render duplicate 'Copy Copy'");
  assert.ok(catalog.includes('tx("Copy")'), "Catalog must use single tx(\"Copy\") label");
  assert.ok(catalog.includes('tx("left")'), "Catalog stock badge must localize 'left'");
  assert.equal(phraseBn["Copy"], "কপি");
});

test("Phase 3: products filter tabs localize All, Implesia, and External", () => {
  const products = read("app/dropshipper/products/page.tsx");
  assert.ok(products.includes('${tx("All")}'));
  assert.ok(products.includes('${tx("Implesia")}'));
  assert.ok(products.includes('${tx("External")}'));
});

test("Phase 3: all dropshipper BN/EN cleanup keys exist with full parity", () => {
  const requiredKeys = [
    "Most Shared Products",
    "Marketing Kit performance — shares, storefront visits, and attributed orders.",
    "shares",
    "visits",
    "deliveries",
    "Default Selling",
    "left",
    "Statement (XLSX)",
    "Lifetime Earned",
    "Most Popular",
    "External Products",
    "Offline Orders / mo",
    "Hide Powered-By Badge",
    "All Entries",
    "Order Profit (Pending)",
    "Profit Unlocked",
    "Return / RTO",
    "Payout Hold",
    "Payout Paid",
    "Payout Refunded",
    "Top-Up",
    "Admin Adjustment",
    "Hidden: over plan limit",
  ];
  for (const key of requiredKeys) {
    assert.ok(key in phraseEn, `Missing EN key: ${key}`);
    assert.ok(key in phraseBn, `Missing BN key: ${key}`);
    assert.ok(phraseBn[key].trim().length > 0, `Empty BN translation for: ${key}`);
  }
});
