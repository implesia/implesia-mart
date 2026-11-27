import assert from "node:assert/strict";
import test from "node:test";

import {
  estimateZoneFeeForWeight,
  formatShippingBreakdownNote,
  formatWeight,
  gramsToWeightInput,
  weightInputToGrams,
  type WeightSlabConfig,
} from "../lib/weight";

const DEFAULT_CONFIG: WeightSlabConfig = {
  insideDhaka: 70,
  dhakaSuburban: 100,
  outsideDhaka: 130,
  weightPricingEnabled: true,
  baseWeightGrams: 1000,
  extraWeightStepGrams: 1000,
  extraFeeInside: 20,
  extraFeeSuburban: 20,
  extraFeeOutside: 20,
  packagingWeightGrams: 0,
  defaultProductWeightGrams: 500,
};

test("formatWeight formats grams and kilograms cleanly", () => {
  assert.equal(formatWeight(null), "");
  assert.equal(formatWeight(undefined), "");
  assert.equal(formatWeight(-5), "");
  assert.equal(formatWeight(0), "0 g");
  assert.equal(formatWeight(450), "450 g");
  assert.equal(formatWeight(999), "999 g");
  assert.equal(formatWeight(1000), "1 kg");
  assert.equal(formatWeight(1250), "1.25 kg");
  assert.equal(formatWeight(2000), "2 kg");
  assert.equal(formatWeight(2500), "2.5 kg");
});

test("weightInputToGrams converts g and kg inputs to exact integer grams", () => {
  assert.equal(weightInputToGrams("", "g"), null);
  assert.equal(weightInputToGrams("   ", "kg"), null);
  assert.equal(weightInputToGrams("-10", "g"), null);
  assert.equal(weightInputToGrams("abc", "g"), null);
  assert.equal(weightInputToGrams("350", "g"), 350);
  assert.equal(weightInputToGrams("1.5", "kg"), 1500);
  assert.equal(weightInputToGrams("2.25", "kg"), 2250);
  assert.equal(weightInputToGrams("0.05", "kg"), 50);
  assert.equal(weightInputToGrams("600", "kg"), null); // exceeds 500kg ceiling
});

test("gramsToWeightInput picks kg for clean >= 1kg multiples and g otherwise", () => {
  assert.deepEqual(gramsToWeightInput(null), { value: "", unit: "g" });
  assert.deepEqual(gramsToWeightInput(450), { value: "450", unit: "g" });
  assert.deepEqual(gramsToWeightInput(1000), { value: "1", unit: "kg" });
  assert.deepEqual(gramsToWeightInput(2500), { value: "2.5", unit: "kg" });
  assert.deepEqual(gramsToWeightInput(1250), { value: "1250", unit: "g" });
});

test("estimateZoneFeeForWeight follows Bangladesh courier slab rules", () => {
  // 1 kg exact -> base fee only
  const atBase = estimateZoneFeeForWeight("outside", 1000, DEFAULT_CONFIG);
  assert.equal(atBase.totalFee, 130);
  assert.equal(atBase.extraFee, 0);
  assert.equal(atBase.extraSteps, 0);

  // 1.001 kg -> 1 started extra kg (+20)
  const justOver = estimateZoneFeeForWeight("inside", 1001, DEFAULT_CONFIG);
  assert.equal(justOver.totalFee, 90);
  assert.equal(justOver.extraFee, 20);
  assert.equal(justOver.extraSteps, 1);

  // 2.5 kg -> 2 started extra kg (+40)
  const heavyOutside = estimateZoneFeeForWeight("outside", 2500, DEFAULT_CONFIG);
  assert.equal(heavyOutside.totalFee, 170);
  assert.equal(heavyOutside.baseFee, 130);
  assert.equal(heavyOutside.extraFee, 40);
  assert.equal(heavyOutside.extraSteps, 2);

  // Disabled weight pricing -> base fee only
  const disabled = estimateZoneFeeForWeight("outside", 5000, {
    ...DEFAULT_CONFIG,
    weightPricingEnabled: false,
  });
  assert.equal(disabled.totalFee, 130);
  assert.equal(disabled.extraFee, 0);

  // Packaging tare weight pushes 950g + 100g = 1050g into 1 extra step
  const withTare = estimateZoneFeeForWeight("suburban", 950, {
    ...DEFAULT_CONFIG,
    packagingWeightGrams: 100,
  });
  assert.equal(withTare.effectiveGrams, 1050);
  assert.equal(withTare.extraSteps, 1);
  assert.equal(withTare.totalFee, 120);
});

test("formatShippingBreakdownNote builds transparent checkout helper text", () => {
  assert.equal(
    formatShippingBreakdownNote({ baseShipping: 130, extraWeightShipping: 0 }),
    null,
  );
  assert.equal(
    formatShippingBreakdownNote({
      baseShipping: 130,
      extraWeightShipping: 40,
      baseWeightGrams: 1000,
    }),
    "Base ৳130 (up to 1 kg) + ৳40 extra weight",
  );
  assert.equal(
    formatShippingBreakdownNote({
      baseShipping: 70,
      extraWeightShipping: 20,
      baseWeightGrams: 500,
    }),
    "Base ৳70 (up to 500 g) + ৳20 extra weight",
  );
});

