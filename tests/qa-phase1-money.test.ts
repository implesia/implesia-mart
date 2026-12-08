import assert from "node:assert/strict";
import test from "node:test";

import {
  buildIdempotentHeaders,
  createAttemptIdempotencyKey,
  formatQuoteFeeBreakdown,
} from "@/lib/dropshipper/idempotency";
import { createDropshipperPayout, createDropshipperTopup } from "@/lib/mart-api/dropshipper";
import {
  createManualPlanPayment,
  subscribePlanWithWallet,
} from "@/lib/mart-api/dropshipper-hybrid";

test("createAttemptIdempotencyKey generates stable prefixed non-empty keys", () => {
  const k1 = createAttemptIdempotencyKey("sub");
  const k2 = createAttemptIdempotencyKey("sub");
  assert.ok(k1.startsWith("sub-"));
  assert.ok(k1.length >= 12 && k1.length <= 80);
  assert.notEqual(k1, k2);
});

test("buildIdempotentHeaders includes Idempotency-Key only when non-empty", () => {
  const withKey = buildIdempotentHeaders("  key-123  ");
  assert.equal(withKey["Idempotency-Key"], "key-123");
  assert.equal(withKey["Content-Type"], "application/json");

  const withoutKey = buildIdempotentHeaders("   ");
  assert.equal("Idempotency-Key" in withoutKey, false);
});

test("formatQuoteFeeBreakdown renders platform fee, packaging fee, and min selling price", () => {
  const text = formatQuoteFeeBreakdown({
    platformFee: 50,
    packagingFee: 20,
    minSellingPrice: 1070,
  });
  assert.ok(text.includes("৳50"));
  assert.ok(text.includes("৳20"));
  assert.ok(text.includes("৳1070"));
  assert.equal(formatQuoteFeeBreakdown(null), "");
});

test("billing, top-up, and payout API helpers send Idempotency-Key and reuse it on retry", async () => {
  const seenHeaders: Array<Record<string, string>> = [];
  const origFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
    const rawHeaders = (init?.headers ?? {}) as Record<string, string>;
    seenHeaders.push({ ...rawHeaders });
    return new Response(
      JSON.stringify({
        id: "req-1",
        amount: 500,
        status: "pending",
        plan: { id: "p1", slug: "growth", name: "Growth" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const subKey = "sub-retry-key-001";
    await subscribePlanWithWallet(
      { plan_id: "p1", billing_cycle: "monthly", auto_renew: true },
      subKey,
    );
    await subscribePlanWithWallet(
      { plan_id: "p1", billing_cycle: "monthly", auto_renew: true },
      subKey,
    );

    const planKey = "plan-retry-key-001";
    await createManualPlanPayment(
      {
        plan_id: "p1",
        billing_cycle: "monthly",
        payment_method: "bkash",
        sender_number: "01700000001",
        transaction_id: "TRX001",
      },
      planKey,
    );

    const topupKey = "topup-retry-key-001";
    await createDropshipperTopup({
      amount: 500,
      paymentMethod: "bkash",
      senderNumber: "01700000001",
      transactionId: "TRX002",
      idempotencyKey: topupKey,
    });

    const payoutKey = "payout-retry-key-001";
    await createDropshipperPayout({
      amount: 500,
      idempotencyKey: payoutKey,
    });

    assert.equal(seenHeaders[0]["Idempotency-Key"], subKey);
    assert.equal(seenHeaders[1]["Idempotency-Key"], subKey);
    assert.equal(seenHeaders[2]["Idempotency-Key"], planKey);
    assert.equal(seenHeaders[3]["Idempotency-Key"], topupKey);
    assert.equal(seenHeaders[4]["Idempotency-Key"], payoutKey);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("quoteDropshipOrder maps low_profit_warning and low_profit_threshold", async () => {
  const { quoteDropshipOrder } = await import("@/lib/mart-api/dropshipper");
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        lines: [],
        delivery_zone: "inside",
        total_weight_grams: 500,
        shipping: 70,
        weight_surcharge: 0,
        wholesale_total: 1000,
        platform_fee: 70,
        customer_subtotal: 1080,
        customer_total: 1150,
        profit_amount: 10,
        can_place_order: true,
        blocked_reason: null,
        fee_breakdown: { platform_fee: 50, packaging_fee: 20, min_selling_price: 1070 },
        low_profit_warning: true,
        low_profit_threshold: 20,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;

  try {
    const q = await quoteDropshipOrder({
      items: [{ productId: "p1", quantity: 1, sellingPrice: 1080 }],
      district: "Dhaka",
    });
    assert.equal(q.profitAmount, 10);
    assert.equal(q.lowProfitWarning, true);
    assert.equal(q.lowProfitThreshold, 20);
    assert.equal(q.feeBreakdown?.minSellingPrice, 1070);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("approveOrderPricingReview posts to approve-pricing-review and clears needsAdminReview", async () => {
  const { approveOrderPricingReview } = await import("@/lib/mart-api/orders");
  const seen: { url: string; method?: string }[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    seen.push({ url: String(input), method: init?.method });
    return new Response(
      JSON.stringify({
        id: "ord-123",
        number: "IM-001",
        source: "direct",
        origin: "online",
        status: "new",
        call_status: "pending",
        payment_status: "unpaid",
        payment_method: "cod",
        payment_reference: "",
        anonymous: true,
        customer_name: "Buyer",
        phone: "01700000001",
        email: "",
        district: "Dhaka",
        area: "Mirpur",
        address: "Road 1",
        notes: "",
        delivery_zone: "inside",
        subtotal: 1020,
        shipping: 70,
        total: 1090,
        total_weight_grams: 500,
        coupon_code: null,
        coupon_discount: 0,
        manual_discount: 0,
        paid_amount: 0,
        due_amount: 1090,
        courier_name: "",
        tracking_number: "",
        printed_at: null,
        ordered_at: null,
        created_at: "2026-12-07T00:00:00Z",
        delivered_at: null,
        returned_at: null,
        items: [],
        partner_fulfillment_status: "pending_partner",
        needs_admin_review: false,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const updated = await approveOrderPricingReview("ord-123");
    assert.ok(seen[0].url.includes("/api/v1/admin/orders/ord-123/approve-pricing-review"));
    assert.equal(seen[0].method, "POST");
    assert.equal(updated.needsAdminReview, false);
  } finally {
    globalThis.fetch = origFetch;
  }
});
