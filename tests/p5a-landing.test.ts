import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildDropshippingFaqJsonLd,
  estimateDropshipEarnings,
  formatPlanDisplayPrice,
} from "@/lib/dropshipper-storefront/p5a-landing-content";
import {
  DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
  type DropshipperPlan,
} from "@/lib/mart-api/dropshipper-hybrid";

function makePlan(overrides: Partial<DropshipperPlan> = {}): DropshipperPlan {
  return {
    id: "p1",
    slug: "growth",
    name: "Growth",
    description: "Scale your store",
    monthly_price: 499,
    yearly_price: 4990,
    max_external_products: 100,
    max_monthly_offline_orders: null,
    allow_landing_funnel: true,
    allow_incomplete_recovery: true,
    allow_capi_and_gtm: true,
    allow_custom_domain: false,
    allow_own_courier_api: false,
    hide_powered_by: true,
    is_active: true,
    is_price_tbd: false,
    sort_order: 2,
    ...overrides,
  };
}

test("formatPlanDisplayPrice handles Starter free, paid Taka, TBD flag, and Launch Mode", () => {
  const starter = makePlan({ slug: "starter", monthly_price: 0, yearly_price: 0 });
  const starterBn = formatPlanDisplayPrice(
    starter,
    "monthly",
    DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
    "bn",
  );
  assert.equal(starterBn.isFree, true);
  assert.equal(starterBn.isTbd, false);
  assert.equal(starterBn.label, "৳0");

  const paid = makePlan({ slug: "growth", monthly_price: 499, yearly_price: 4990 });
  const paidYearlyEn = formatPlanDisplayPrice(
    paid,
    "yearly",
    DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
    "en",
  );
  assert.equal(paidYearlyEn.label, "৳4,990");
  assert.equal(paidYearlyEn.subLabel, "/ year");

  // Explicit TBD flag
  const tbdPlan = makePlan({ slug: "business", is_price_tbd: true });
  const tbdBn = formatPlanDisplayPrice(
    tbdPlan,
    "monthly",
    DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
    "bn",
  );
  assert.equal(tbdBn.isTbd, true);
  assert.equal(tbdBn.label, "শীঘ্রই ঘোষণা");

  // Launch mode with 0-priced paid tier shows TBD
  const launchSettings = { ...DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS, launch_mode_enabled: true };
  const launchGrowth = makePlan({ slug: "growth", monthly_price: 0, yearly_price: 0 });
  const launchEn = formatPlanDisplayPrice(launchGrowth, "monthly", launchSettings, "en");
  assert.equal(launchEn.isTbd, true);
  assert.equal(launchEn.label, "Price TBD");
});

test("estimateDropshipEarnings scales profit cleanly and clamps non-negative", () => {
  const res = estimateDropshipEarnings({
    referenceRetailPrice: 1290,
    referenceProfitMin: 220,
    referenceProfitMax: 350,
    sellingPrice: 1390,
    ordersPerMonth: 20,
  });
  assert.equal(res.perOrderMin, 320);
  assert.equal(res.perOrderMax, 450);
  assert.equal(res.monthlyMin, 6400);
  assert.equal(res.monthlyMax, 9000);

  const clamped = estimateDropshipEarnings({
    referenceRetailPrice: 1290,
    referenceProfitMin: 220,
    referenceProfitMax: 350,
    sellingPrice: 500,
    ordersPerMonth: 10,
  });
  assert.equal(clamped.perOrderMin, 0);
  assert.equal(clamped.monthlyMin, 0);
});

test("buildDropshippingFaqJsonLd outputs valid FAQPage JSON-LD with live settings", () => {
  const settings = {
    ...DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
    payout_unlock_days: 5,
    min_withdrawal_amount: 1000,
    approval_review_time_bn: "১২ ঘণ্টার মধ্যে যাচাই",
  };
  const jsonLd = buildDropshippingFaqJsonLd(settings, "bn");
  assert.equal(jsonLd["@type"], "FAQPage");
  assert.ok(jsonLd.mainEntity.length >= 5);
  const combined = JSON.stringify(jsonLd);
  assert.ok(combined.includes("T+5"));
  assert.ok(combined.includes("৳1,000"));
  assert.ok(combined.includes("১২ ঘণ্টার মধ্যে যাচাই"));
});

test("app/sitemap.ts includes /dropshipping static route", () => {
  const sitemapPath = path.join(process.cwd(), "app", "sitemap.ts");
  const src = fs.readFileSync(sitemapPath, "utf8");
  assert.ok(src.includes('"/dropshipping"'));
});
