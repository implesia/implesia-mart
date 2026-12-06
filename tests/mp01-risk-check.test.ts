import assert from "node:assert/strict";
import test from "node:test";

import { resolveDropshipperBackendPath } from "@/lib/dropshipper/bff-allowlist";
import { mapOrderRiskAssessment } from "@/lib/mart-api/order-risk";

test("dropshipper BFF allowlist permits partner risk-check endpoint", () => {
  assert.equal(resolveDropshipperBackendPath(["risk-check"]), "/api/v1/dropshipper/risk-check");
  assert.equal(resolveDropshipperBackendPath(["admin", "customers", "risk-check"]), null);
});

test("mapOrderRiskAssessment maps partner-safe payload with call-first and advance flags", () => {
  const mapped = mapOrderRiskAssessment({
    risk_level: "high",
    is_new_customer: false,
    call_first: true,
    advance_required: true,
    reasons_bn: ["আমাদের সিস্টেমে আগে ২টি রিটার্ন (RTO) হয়েছে"],
    reasons_en: ["2 previous returned order(s) in our history"],
    own_db: {
      total_orders: 3,
      delivered: 1,
      returned: 2,
      cancelled: 0,
      success_ratio: 0.3333,
      total_orders_90d: 3,
      delivered_90d: 1,
      returned_90d: 2,
      cancelled_90d: 0,
      success_ratio_90d: 0.3333,
      orders_last_24h: 1,
    },
    courier_success_rate: 0.4,
    courier_finished_parcels: 5,
    courier_checked_at: "2026-12-06T05:00:00Z",
  });

  assert.equal(mapped.riskLevel, "high");
  assert.equal(mapped.callFirst, true);
  assert.equal(mapped.advanceRequired, true);
  assert.equal(mapped.ownDb.returned, 2);
  assert.equal(mapped.courierSuccessRate, 0.4);
  assert.equal(mapped.courierFinishedParcels, 5);
  assert.equal(mapped.reasonsEn.length, 1);
  assert.equal(mapped.reasonsBn.length, 1);
});

test("mapOrderRiskAssessment safely defaults unexpected values to unknown", () => {
  const mapped = mapOrderRiskAssessment({
    risk_level: "unexpected",
  });
  assert.equal(mapped.riskLevel, "unknown");
  assert.equal(mapped.callFirst, false);
  assert.equal(mapped.advanceRequired, false);
  assert.equal(mapped.ownDb.totalOrders, 0);
  assert.equal(mapped.courierSuccessRate, null);
});
