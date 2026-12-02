import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bn, en } from "../lib/i18n/messages";
import { phraseBn, phraseEn } from "../lib/i18n/phrases";
import {
  forgotCustomerPassword,
  validateResetPasswordToken,
  verifyCustomerEmail,
} from "../lib/mart-api/customer";
import { buildDropshipperApplyPayload } from "../lib/mart-api/dropshipper";

describe("Phase 2 — Email, Password Reset & Email Verification", () => {
  it("includes normalized email in buildDropshipperApplyPayload when provided", () => {
    const withEmail = buildDropshipperApplyPayload({
      shopName: "Dhaka Tech",
      shopPhone: "01711112222",
      email: "  Partner@Example.COM ",
      payoutMethod: "bkash",
      payoutAccountNumber: "01711112222",
    });
    assert.equal(withEmail.email, "partner@example.com");

    const withoutEmail = buildDropshipperApplyPayload({
      shopName: "Dhaka Tech",
      shopPhone: "01711112222",
      payoutMethod: "bkash",
      payoutAccountNumber: "01711112222",
    });
    assert.equal("email" in withoutEmail, false);
  });

  it("calls forgot-password, validate, and verify-email BFF endpoints cleanly", async () => {
    const origFetch = globalThis.fetch;
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({
        url,
        method: init?.method,
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      if (url.includes("/reset-password/validate")) {
        return new Response(JSON.stringify({ valid: true, expires_at: "2026-12-02T12:00:00Z" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ message: "OK" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      const f = await forgotCustomerPassword(" 01712345678 ", "cf-tok-1");
      assert.equal(f.message, "OK");
      assert.equal(calls[0]?.url, "/api/customer/forgot-password");
      assert.deepEqual(JSON.parse(calls[0]?.body ?? "{}"), {
        identifier: "01712345678",
        turnstile_token: "cf-tok-1",
      });

      const v = await validateResetPasswordToken("abc123token");
      assert.equal(v.valid, true);
      assert.equal(v.expiresAt, "2026-12-02T12:00:00Z");

      const ve = await verifyCustomerEmail("verify-tok-1");
      assert.equal(ve.message, "OK");
      assert.equal(calls[2]?.url, "/api/customer/verify-email");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("has both en and bn translations for all Phase 2 error codes and key UI phrases", () => {
    for (const code of [
      "invalid_or_expired_token",
      "email_required",
      "email_required_for_dropshipper",
    ] as const) {
      assert.ok(en.errors[code], `missing en.errors.${code}`);
      assert.ok(bn.errors[code], `missing bn.errors.${code}`);
    }

    for (const phrase of [
      "পাসওয়ার্ড ভুলে গেছেন?",
      "পাসওয়ার্ড রিসেট করুন",
      "রিসেট লিংক পাঠান",
      "নতুন পাসওয়ার্ড সেট করুন",
      "অ্যাকাউন্টে ইমেইল যুক্ত করুন",
      "ভেরিফিকেশন লিংক পাঠান",
      "অ্যাকাউন্ট ইমেইল *",
    ]) {
      assert.ok(phraseEn[phrase], `missing phraseEn for ${phrase}`);
      assert.ok(phraseBn[phrase], `missing phraseBn for ${phrase}`);
    }
  });
});
