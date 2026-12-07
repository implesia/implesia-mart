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
