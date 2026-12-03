import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bn, en } from "../lib/i18n/messages";
import { phraseBn, phraseEn } from "../lib/i18n/phrases";
import { buildInventoryQuery } from "../lib/mart-api/admin-dropship-inventory";

describe("Dropship Inventory Reports & Catalog Excel Import", () => {
  it("provides bilingual en + bn error messages for out_of_stock", () => {
    assert.ok(en.errors.out_of_stock.length > 10);
    assert.ok(bn.errors.out_of_stock.length > 10);
  });

  it("includes bilingual phrases for demand-vs-stock, held stock, and catalog Excel import", () => {
    const keys = [
      "Inventory & Demand",
      "Demand vs Stock",
      "Partner Products",
      "Stock Held (Awaiting Partner)",
      "Catalog Excel Import",
      "Download Blank Template (.xlsx)",
      "Upload .xlsx to Preview",
      "Undo Import",
      "Export .xlsx",
    ];
    for (const k of keys) {
      assert.ok(phraseEn[k], `Missing EN phrase: ${k}`);
      assert.ok(phraseBn[k], `Missing BN phrase: ${k}`);
    }
  });

  it("builds inventory report query strings cleanly", () => {
    assert.equal(buildInventoryQuery({}), "");
    assert.equal(
      buildInventoryQuery({ dropship_only: true, lead_days: 7, q: "   ", page: 1 }),
      "?dropship_only=true&lead_days=7&page=1",
    );
  });
});
