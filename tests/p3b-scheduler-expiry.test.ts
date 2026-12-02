import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bn, en } from "../lib/i18n/messages";
import { phraseBn, phraseEn } from "../lib/i18n/phrases";
import type {
  AdminSchedulerOverview,
  DropshippingSettings,
  ScheduledJobConfig,
} from "../lib/mart-api/admin-dropshipping";
import type { EffectivePlan } from "../lib/mart-api/dropshipper-hybrid";
import type { PublicStorefront } from "../lib/mart-api/public-stores";

describe("Phase 3B — Scheduler, Expiry Hold & Nightly Summary", () => {
  it("provides bilingual en + bn error messages for partner_orders_on_hold", () => {
    assert.ok(en.errors.partner_orders_on_hold.length > 10);
    assert.ok(bn.errors.partner_orders_on_hold.length > 10);
  });

  it("includes Phase 3B scheduler, hold banner, and storefront checkout phrases in both en and bn", () => {
    const requiredKeys = [
      "Scheduler & Plan Expiry",
      "Scheduler & Expiry",
      "Expiry Policy & Order Timeouts",
      "Downgrade to Free (Starter)",
      "Hold New Orders (until renewed)",
      "Scheduled Jobs",
      "Recent Job Runs",
      "Run Now",
      "New orders are paused (plan expired).",
      "Renew Plan Now",
      "This store is temporarily not accepting new online orders.",
      "Please contact the shop directly for assistance",
    ];
    for (const key of requiredKeys) {
      assert.ok(phraseEn[key], `Missing EN phrase: ${key}`);
      assert.ok(phraseBn[key], `Missing BN phrase: ${key}`);
    }
  });

  it("supports Phase 3B typed shapes for settings, scheduler jobs, effective plan, and storefront hold", () => {
    const policy: DropshippingSettings["subscriptionExpiryPolicy"] = "hold_new_orders";
    const job: Partial<ScheduledJobConfig> = {
      job_name: "nightly_telegram_summary",
      schedule_kind: "daily_dhaka",
      daily_hour_dhaka: 21,
      daily_minute_dhaka: 0,
      enabled: true,
    };
    const overview: Partial<AdminSchedulerOverview> = { jobs: [], recent_runs: [] };
    const effective: Partial<EffectivePlan> = { order_hold_active: true };
    const store: Partial<PublicStorefront> = { orders_on_hold: true };

    assert.equal(policy, "hold_new_orders");
    assert.equal(job.daily_hour_dhaka, 21);
    assert.deepEqual(overview.jobs, []);
    assert.equal(effective.order_hold_active, true);
    assert.equal(store.orders_on_hold, true);
  });
});
