import assert from "node:assert/strict";
import test from "node:test";

import {
  COURIER_NOT_CONFIGURED_MESSAGE,
  RISK_TONE_CLASS,
  courierCheckIsUnconfigured,
  courierRiskBadge,
  customerReportHref,
  customerReportPhoneError,
  customerRiskSummary,
  emptyCourierCheck,
  formatSuccessRate,
  mapCustomerReport,
  type CustomerReport,
} from "@/lib/admin/customer-report";
import { normalizeBdPhone } from "@/lib/admin/orders-desk";

test("customer report phone accepts a Bangladesh mobile and refuses the rest", () => {
  assert.equal(customerReportPhoneError("01712-345-678"), null);
  assert.equal(normalizeBdPhone("01712-345-678"), "01712345678");
  assert.equal(customerReportPhoneError("+880 1712 345678"), null);
  assert.equal(normalizeBdPhone("+880 1712 345678"), "01712345678");
  assert.equal(customerReportPhoneError("০১৭১২৩৪৫৬৭৮"), null);
  assert.equal(normalizeBdPhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
  assert.equal(customerReportPhoneError("8801712345678"), null);
  assert.equal(customerReportPhoneError(""), "Enter an 11-digit Bangladesh mobile number.");
  assert.equal(customerReportPhoneError("01123456789"), "Enter an 11-digit Bangladesh mobile number.");
  assert.equal(customerReportPhoneError("12345"), "Enter an 11-digit Bangladesh mobile number.");
  assert.equal(customerReportPhoneError("0171234567"), "Enter an 11-digit Bangladesh mobile number.");
});

test("customer report link keeps the normalised phone", () => {
  assert.equal(customerReportHref("+8801712345678"), "/admin/orders/customer-report?phone=01712345678");
});

test("courier risk maps to green, amber, red, and grey", () => {
  assert.deepEqual(courierRiskBadge("low"), { label: "Low risk", tone: "green" });
  assert.deepEqual(courierRiskBadge("medium"), { label: "Medium risk", tone: "amber" });
  assert.deepEqual(courierRiskBadge("high"), { label: "High risk", tone: "red" });
  assert.deepEqual(courierRiskBadge("unknown"), { label: "Unknown", tone: "grey" });
  assert.match(RISK_TONE_CLASS.green, /emerald/);
  assert.match(RISK_TONE_CLASS.amber, /amber/);
  assert.match(RISK_TONE_CLASS.red, /rose/);
  assert.match(RISK_TONE_CLASS.grey, /slate/);
});

test("success rate and the quick summary hide a courier risk that was never checked", () => {
  assert.equal(formatSuccessRate(null), "—");
  assert.equal(formatSuccessRate(66.666), "66.67%");
  const base = {
    summary: {
      totalOrders: 1,
      byStatus: { new: 1, confirmed: 0, packed: 0, shipped: 0, delivered: 0, cancelled: 0, returned: 0 },
      deliveredCount: 0,
      cancelledCount: 0,
      returnedCount: 0,
      successRate: null,
      totalSpent: 0,
      firstOrderAt: null,
      lastOrderAt: null,
      onlineCount: 1,
      offlineCount: 0,
    },
    courierCheck: emptyCourierCheck(),
  } satisfies Pick<CustomerReport, "summary" | "courierCheck">;
  assert.equal(customerRiskSummary(base).ordersLabel, "1 past order");
  assert.equal(customerRiskSummary(base).risk, null);
  const cached = customerRiskSummary({
    ...base,
    summary: { ...base.summary, totalOrders: 4, successRate: 50 },
    courierCheck: { ...emptyCourierCheck(), checkedAt: "2026-11-23T04:00:00.000Z", riskLevel: "high" },
  });
  assert.equal(cached.ordersLabel, "4 past orders");
  assert.equal(cached.successLabel, "50.00%");
  assert.equal(cached.risk?.tone, "red");
});

test("an unconfigured courier check is the Bengali empty state", () => {
  assert.equal(courierCheckIsUnconfigured(emptyCourierCheck()), true);
  assert.equal(
    courierCheckIsUnconfigured({
      enabled: true,
      providers: [{ provider: "Steadfast", status: "not_configured" }],
    }),
    true,
  );
  assert.equal(
    courierCheckIsUnconfigured({
      enabled: true,
      providers: [
        { provider: "Steadfast", status: "ok" },
        { provider: "Paperfly", status: "not_configured" },
      ],
    }),
    false,
  );
  assert.equal(COURIER_NOT_CONFIGURED_MESSAGE, "Courier API এখনো যুক্ত করা হয়নি");
});

test("the report mapper keeps the contract and survives a missing courier block", () => {
  const report = mapCustomerReport({
    phone: "01712345678",
    customer: { id: "c1", name: "Nusrat Jahan", email: "nusrat@example.com" },
    summary: {
      total_orders: 2,
      by_status: { new: 0, confirmed: 0, packed: 0, shipped: 1, delivered: 1, cancelled: 0, returned: 0 },
      delivered_count: 1,
      cancelled_count: 0,
      returned_count: 0,
      success_rate: "100",
      total_spent: 2450,
      first_order_at: "2026-10-01T00:00:00.000Z",
      last_order_at: "2026-11-20T00:00:00.000Z",
      online_count: 2,
      offline_count: 0,
    },
    orders: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        number: "IM-A1B2C3D4",
        status: "delivered",
        origin: "online",
        total: 2450,
        created_at: "2026-11-02T06:15:00.000Z",
        tracking_number: "STF1001",
      },
      { id: "", number: "IM-SKIP" },
    ],
    courier_check: {
      enabled: false,
      checked_at: null,
      stale: true,
      totals: { total_parcels: 0, delivered: 0, returned_or_cancelled: 0, success_rate: null },
      risk_level: "nope",
      providers: [{ provider: "RedX", status: "error", total_parcels: 1, delivered: 0, returned_or_cancelled: 0, success_rate: null, error_message: "Timed out" }],
    },
  });
  assert.equal(report.customer?.name, "Nusrat Jahan");
  assert.equal(report.summary.successRate, 100);
  assert.equal(report.summary.byStatus.delivered, 1);
  assert.equal(report.orders.length, 1);
  assert.equal(report.orders[0]?.trackingNumber, "STF1001");
  assert.equal(report.courierCheck.enabled, false);
  assert.equal(report.courierCheck.riskLevel, "unknown");
  assert.equal(report.courierCheck.providers[0]?.errorMessage, "Timed out");
  assert.equal(report.courierCheck.stale, true);

  const bare = mapCustomerReport({ phone: "01700000000", customer: null, summary: {}, orders: [] });
  assert.equal(bare.customer, null);
  assert.equal(bare.courierCheck.enabled, false);
  assert.equal(bare.summary.totalOrders, 0);
  assert.throws(() => mapCustomerReport(null));
});

test("customer report mapper normalizes 0-1 success_rate and preserves Steadfast ratio metadata", () => {
  const report = mapCustomerReport({
    phone: "01701577158",
    customer: null,
    summary: {
      total_orders: 1,
      by_status: { new: 0, confirmed: 1, packed: 0, shipped: 0, delivered: 0, cancelled: 0, returned: 0 },
      delivered_count: 0,
      cancelled_count: 0,
      returned_count: 0,
      success_rate: 0.5,
      total_spent: 0,
      first_order_at: "2026-12-08T11:37:34.622089Z",
      last_order_at: "2026-12-08T11:37:34.622089Z",
      online_count: 1,
      offline_count: 0,
    },
    orders: [],
    courier_check: {
      enabled: true,
      checked_at: "2026-12-08T12:00:00Z",
      stale: false,
      totals: { total_parcels: 0, delivered: 0, returned_or_cancelled: 0, success_rate: 0.84 },
      risk_level: "low",
      providers: [
        {
          provider: "steadfast",
          status: "ok",
          total_parcels: null,
          delivered: null,
          returned_or_cancelled: null,
          success_rate: 0.84,
          error_message: null,
          delivery_ratio: 84,
          cancellation_ratio: 15,
          volume_band: "high",
          volume_range: "25+",
          fraud_reports_count: 0,
          fraud_categories: [],
          fraud_keywords: [],
          reported_by_you: false,
        },
      ],
    },
  });
  assert.equal(report.summary.successRate, 50);
  assert.equal(report.courierCheck.totals.successRate, 84);
  assert.equal(report.courierCheck.riskLevel, "low");
  const sf = report.courierCheck.providers[0];
  assert.equal(sf?.deliveryRatio, 84);
  assert.equal(sf?.cancellationRatio, 15);
  assert.equal(sf?.volumeBand, "high");
  assert.equal(sf?.volumeRange, "25+");
  assert.equal(sf?.fraudReportsCount, 0);
  assert.equal(sf?.reportedByYou, false);
});

