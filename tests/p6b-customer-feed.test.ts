import assert from "node:assert/strict";
import test from "node:test";

import { selectVisibleTierOffers } from "../app/(client)/products/_lib/tier-display";
import { phraseBn, phraseEn } from "../lib/i18n/phrases";

test("selectVisibleTierOffers returns all offers when 2 or fewer exist", () => {
  const two = [
    { quantity: 2, label: "2+ pcs · 5% off", percent: 5 },
    { quantity: 5, label: "5+ pcs · 10% off", percent: 10 },
  ];
  const res = selectVisibleTierOffers(two, false);
  assert.equal(res.visible.length, 2);
  assert.equal(res.hiddenCount, 0);
});

test("selectVisibleTierOffers shows best 2 tiers initially and expands on more toggle", () => {
  const four = [
    { quantity: 2, label: "2+ pcs · 5% off", percent: 5 },
    { quantity: 5, label: "5+ pcs · 10% off", percent: 10 },
    { quantity: 10, label: "10+ pcs · 15% off", percent: 15 },
    { quantity: 20, label: "20+ pcs · 25% off", percent: 25 },
  ];

  const collapsed = selectVisibleTierOffers(four, false);
  assert.equal(collapsed.visible.length, 2);
  assert.equal(collapsed.hiddenCount, 2);
  assert.deepEqual(
    collapsed.visible.map((t) => t.quantity),
    [10, 20],
  );

  const expanded = selectVisibleTierOffers(four, true);
  assert.equal(expanded.visible.length, 4);
  assert.equal(expanded.hiddenCount, 0);
});

test("Phase 6B customer self-service and tier strings exist in both EN and BN dictionaries", () => {
  const keys = [
    "আরও",
    "কম দেখুন",
    "আবার কিনুন",
    "অর্ডার বাতিল",
    "রিটার্ন / রিপ্লেসমেন্ট",
    "রিটার্ন ও রিপ্লেসমেন্ট কিউ",
  ];
  for (const key of keys) {
    assert.ok(phraseEn[key], `Missing EN phrase for ${key}`);
    assert.ok(phraseBn[key], `Missing BN phrase for ${key}`);
  }
});
