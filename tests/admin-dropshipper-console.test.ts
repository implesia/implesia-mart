import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ADMIN_NAV } from "../app/admin/_config/nav";
import { phraseBn, phraseEn } from "../lib/i18n/phrases";
import { buildQuery } from "../lib/mart-api/admin-dropshipper-console";

describe("Admin Dropshipper Console", () => {
  it("keeps all legacy dropshipping URLs accessible under the nested Dropshipper sidebar group", () => {
    const group = ADMIN_NAV.find((g) => g.module === "dropshipping");
    assert.ok(group, "Dropshipper nav group must exist");
    assert.equal(group.title, "Dropshipper");

    const allHrefs = new Set<string>();
    for (const item of group.items) {
      allHrefs.add(item.href);
      for (const child of item.children ?? []) {
        allHrefs.add(child.href);
      }
    }

    const requiredHrefs = [
      "/admin/dropshipping",
      "/admin/dropshipping/partners",
      "/admin/dropshipping/partners?status=pending",
      "/admin/dropshipping/partners?status=suspended",
      "/admin/dropshipping/subscriptions",
      "/admin/dropshipping/subscriptions?expiring=7",
      "/admin/dropshipping/plans",
      "/admin/dropshipping/payouts",
      "/admin/dropshipping/topups",
      "/admin/dropshipping/wallet-adjustments",
      "/admin/dropshipping/reports/performance",
      "/admin/dropshipping/reports/inventory-demand",
      "/admin/dropshipping/activity",
      "/admin/dropshipping/settings",
    ];
    for (const href of requiredHrefs) {
      assert.ok(allHrefs.has(href), `Missing sidebar href: ${href}`);
    }
  });

  it("builds clean query strings skipping empty values", () => {
    assert.equal(buildQuery({}), "");
    assert.equal(
      buildQuery({ status: "active", expiring_in_days: 7, q: "   ", page: 2 }),
      "?status=active&expiring_in_days=7&page=2",
    );
  });

  it("provides bilingual en + bn phrases for console nav, tabs, and reports", () => {
    const keys = [
      "Dropshipper",
      "Subscriptions Overview & Directory",
      "Partner Performance Report",
      "Dropship Inventory & Demand",
      "Dropshipper Activity Log",
      "Wallet & Payouts",
      "Grant / Extend Plan",
      "Export .xlsx",
    ];
    for (const k of keys) {
      assert.ok(phraseEn[k], `Missing EN phrase: ${k}`);
      assert.ok(phraseBn[k], `Missing BN phrase: ${k}`);
    }
  });
});
