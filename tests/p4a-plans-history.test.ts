import assert from "node:assert/strict";
import test from "node:test";

import { bn, en } from "@/lib/i18n/messages";
import { phraseBn, phraseEn } from "@/lib/i18n/phrases";
import { DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS } from "@/lib/mart-api/dropshipper-hybrid";

test("Phase 4A error codes exist in both en and bn dictionaries", () => {
  assert.ok(en.errors.plan_price_tbd.length > 5);
  assert.ok(bn.errors.plan_price_tbd.length > 5);
  assert.ok(en.errors.plan_feature_locked.length > 5);
  assert.ok(bn.errors.plan_feature_locked.length > 5);
});

test("Phase 4A UI phrases exist in both English and Bangla", () => {
  assert.equal(phraseBn["Upgrade"], "আপগ্রেড করুন");
  assert.equal(phraseEn["Upgrade"], "Upgrade");
  assert.ok(phraseBn["Subscription Period History"]);
  assert.ok(phraseBn["Account Event Timeline"]);
  assert.ok(phraseBn["Launch Offer — Free For All"]);
  assert.ok(phraseBn["Grant / Change Plan"]);
});

test("Public dropshipping settings default has launch_free_mode disabled", () => {
  assert.equal(DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.launch_free_mode, false);
  assert.equal(DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.launch_free_ends_at, null);
});
