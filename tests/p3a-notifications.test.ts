import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bn, en } from "../lib/i18n/messages";
import { phraseBn, phraseEn } from "../lib/i18n/phrases";
import { mapAdminDropshippingBadges } from "../lib/mart-api/admin-dropshipping";
import { mapPartnerNotificationPrefs } from "../lib/mart-api/dropshipper";

describe("Phase 3A — Dropshipping Badges & Partner Notification Preferences", () => {
  it("maps admin dropshipping badge counts from API snake_case payload", () => {
    const badges = mapAdminDropshippingBadges({
      pending_applications: 2,
      pending_payouts: 3,
      pending_topups: 1,
      pending_plan_payments: 4,
      pending_account_changes: 1,
      awaiting_partner_orders: 5,
      total: 16,
    });
    assert.deepEqual(badges, {
      pendingApplications: 2,
      pendingPayouts: 3,
      pendingTopups: 1,
      pendingPlanPayments: 4,
      pendingAccountChanges: 1,
      awaitingPartnerOrders: 5,
      total: 16,
    });
  });

  it("maps partner notification preferences preserving locked flag", () => {
    const prefs = mapPartnerNotificationPrefs({
      items: [
        { category: "order_updates", in_app: false, push: true, email: false, locked: false },
        { category: "money_payouts", in_app: true, push: true, email: true, locked: true },
        { category: "account_security", in_app: true, push: true, email: false, locked: true },
      ],
    });
    assert.equal(prefs.length, 3);
    assert.equal(prefs[0]?.inApp, false);
    assert.equal(prefs[0]?.locked, false);
    assert.equal(prefs[1]?.email, true);
    assert.equal(prefs[1]?.locked, true);
    assert.equal(prefs[2]?.locked, true);
  });

  it("includes EN and BN translations for Phase 3A nav and preference labels", () => {
    assert.ok(en.nav["Notification Preferences"]);
    assert.ok(bn.nav["Notification Preferences"]);
    for (const phrase of [
      "নোটিফিকেশন পছন্দ",
      "অর্ডার স্ট্যাটাস আপডেট",
      "অসম্পূর্ণ চেকআউট অ্যালার্ট",
      "ওয়ালেট, পেআউট ও পেমেন্ট",
      "অ্যাকাউন্ট ও নিরাপত্তা",
      "আবশ্যক — বন্ধ করা যাবে না",
      "পছন্দ সংরক্ষণ করুন",
    ]) {
      assert.ok(phraseEn[phrase], `missing phraseEn for ${phrase}`);
      assert.ok(phraseBn[phrase], `missing phraseBn for ${phrase}`);
    }
  });
});
