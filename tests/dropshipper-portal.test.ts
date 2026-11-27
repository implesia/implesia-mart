import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateDropshipProfit,
  getNegativeWalletState,
  previewShopSlug,
  validateSellingPrice,
} from "../lib/dropshipper/helpers.ts";

test("calculateDropshipProfit computes wholesale, fees, customer total, and net profit", () => {
  const result = calculateDropshipProfit({
    lines: [
      { wholesalePrice: 500, sellingPrice: 850, quantity: 2 },
      { wholesalePrice: 300, sellingPrice: 450, quantity: 1 },
    ],
    shipping: 70,
    platformFeePercent: 2,
    packagingFeeFlat: 20,
  });

  // wholesale = 1000 + 300 = 1300; subtotal = 1700 + 450 = 2150
  // platformFee = round(1300 * 0.02) + 20 = 26 + 20 = 46
  // netProfit = 2150 - 1300 - 46 = 804
  assert.equal(result.wholesaleTotal, 1300);
  assert.equal(result.customerSubtotal, 2150);
  assert.equal(result.platformFee, 46);
  assert.equal(result.customerTotal, 2220);
  assert.equal(result.netProfit, 804);
  assert.equal(result.marginPercent, 37.4);
});

test("validateSellingPrice enforces wholesale floor and min/max guardrails", () => {
  const belowWholesale = validateSellingPrice({
    sellingPrice: 450,
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.equal(belowWholesale.valid, false);
  assert.match(belowWholesale.error ?? "", /wholesale/i);

  const belowMin = validateSellingPrice({
    sellingPrice: 520,
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.equal(belowMin.valid, false);
  assert.match(belowMin.error ?? "", /minimum/i);

  const aboveMax = validateSellingPrice({
    sellingPrice: 1300,
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.equal(aboveMax.valid, false);
  assert.match(aboveMax.error ?? "", /maximum/i);

  const ok = validateSellingPrice({
    sellingPrice: 850,
    wholesalePrice: 500,
    minSellPrice: 550,
    maxSellPrice: 1200,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.error, null);
});

test("getNegativeWalletState classifies healthy, warning, and blocked states", () => {
  const healthy = getNegativeWalletState(450, -200);
  assert.equal(healthy.severity, "none");
  assert.equal(healthy.isNegative, false);
  assert.equal(healthy.isBlocked, false);
  assert.equal(healthy.amountNeededToClear, 0);

  const warning = getNegativeWalletState(-130, -200);
  assert.equal(warning.severity, "warning");
  assert.equal(warning.isNegative, true);
  assert.equal(warning.isBlocked, false);
  assert.equal(warning.amountNeededToClear, 130);
  assert.equal(warning.amountNeededToUnblock, 0);

  const blocked = getNegativeWalletState(-260, -200);
  assert.equal(blocked.severity, "blocked");
  assert.equal(blocked.isNegative, true);
  assert.equal(blocked.isBlocked, true);
  assert.equal(blocked.amountNeededToClear, 260);
  assert.equal(blocked.amountNeededToUnblock, 60);
});

test("previewShopSlug normalizes shop names into clean URL slugs", () => {
  assert.equal(previewShopSlug("Urban Attire BD!"), "urban-attire-bd");
  assert.equal(previewShopSlug("   "), "my-shop");
});
