import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { POST as postForgotPasswordRoute } from "@/app/api/customer/forgot-password/route";
import {
  GET as getCustomerOrdersRoute,
  POST as postCustomerOrdersRoute,
} from "@/app/api/customer/orders/route";
import { POST as postCustomerOrdersQuoteRoute } from "@/app/api/customer/orders/quote/route";
import { forwardClientContextHeaders } from "@/lib/auth/cookies";
import {
  isJwtExpiredOrExpiring,
  resolveCustomerAccessToken,
} from "@/lib/auth/customer-bff";
import { setCustomerCartAuthenticated } from "@/lib/mart-api/cart";
import { placeOrder, quoteOrder } from "@/lib/mart-api/orders";
import {
  readTurnstileSiteKey,
  shouldWaitForTurnstileToken,
} from "@/lib/turnstile";

const ROOT = process.cwd();

test("P0: /register page is a Server Component reading Turnstile sitekey at runtime", () => {
  const pageSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/register/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    pageSrc,
    /["']use client["']/,
    "register/page.tsx must be a Server Component so Worker runtime env is read per request",
  );
  assert.match(pageSrc, /await connection\(\)/);
  assert.match(pageSrc, /readTurnstileSiteKey\(\)/);
  assert.match(pageSrc, /<RegisterForm\s+turnstileSiteKey=\{turnstileSiteKey\}\s*\/>/);

  const formSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/register/_components/register-form.tsx"),
    "utf8",
  );
  assert.match(formSrc, /^["']use client["'];/m);
  assert.doesNotMatch(
    formSrc,
    /process\.env\.NEXT_PUBLIC_TURNSTILE_SITE_KEY/,
    "Client register form must receive turnstileSiteKey as a prop, never inline static process.env",
  );
  assert.match(formSrc, /\{siteKey\s*\?\s*\(\s*<StoreTurnstile/);
  assert.match(formSrc, /shouldWaitForTurnstileToken\(siteKey,\s*token\)/);
});

test("P0: empty runtime Turnstile sitekey does not block registration; non-empty requires token", () => {
  assert.equal(readTurnstileSiteKey({}), "");
  assert.equal(readTurnstileSiteKey({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "   " }), "");
  assert.equal(shouldWaitForTurnstileToken("", ""), false);
  assert.equal(shouldWaitForTurnstileToken("   ", ""), false);

  const runtimeKey = readTurnstileSiteKey({
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: " 0x4AAAAAAA_runtime_key ",
  });
  assert.equal(runtimeKey, "0x4AAAAAAA_runtime_key");
  assert.equal(shouldWaitForTurnstileToken(runtimeKey, ""), true);
  assert.equal(shouldWaitForTurnstileToken(runtimeKey, "valid-token"), false);
});

test("P0: quoteOrder and placeOrder use customer BFF routes when authenticated and publicFetch when guest", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const originalFetch = globalThis.fetch;

  const sampleQuote = {
    items: [
      {
        product_id: "11111111-1111-1111-1111-111111111111",
        variant_id: null,
        cart_item_id: "22222222-2222-2222-2222-222222222222",
        title: "Test Dress",
        slug: "test-dress",
        image_src: "/media/test.jpg",
        unit_price: 1200,
        quantity: 2,
        line_total: 2400,
        available: true,
        max_quantity: 10,
        selection: [],
      },
    ],
    item_count: 2,
    subtotal: 2400,
    shipping: 60,
    total: 2460,
    delivery_zone: "inside",
    delivery_available: true,
    bangla_qr_options: [],
    coupon: null,
  };

  const sampleOrder = {
    id: "33333333-3333-3333-3333-333333333333",
    number: "IM-TEST0001",
    source: "cart",
    status: "new",
    payment_method: "cod",
    advance_percent: null,
    advance_amount: 0,
    due_amount: 2460,
    payment_reference: "",
    anonymous: false,
    customer_name: "Test Customer",
    phone: "01700000000",
    email: "test@example.com",
    district: "Dhaka",
    area: "Mirpur",
    address: "House 1",
    notes: "",
    delivery_zone: "inside",
    subtotal: 2400,
    shipping: 60,
    total: 2460,
    items: [],
    created_at: "2026-12-13T10:00:00Z",
  };

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const payload = url.includes("/quote") ? sampleQuote : sampleOrder;
    return new Response(JSON.stringify(payload), {
      status: url.includes("/quote") ? 200 : 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    setCustomerCartAuthenticated(true);
    const authQuote = await quoteOrder({
      source: "cart",
      district: "Dhaka",
      area: "Mirpur",
    });
    assert.equal(authQuote.itemCount, 2);
    assert.equal(calls[0]?.url, "/api/customer/orders/quote");
    assert.equal(calls[0]?.init?.credentials, "same-origin");

    await placeOrder({
      source: "cart",
      district: "Dhaka",
      area: "Mirpur",
      idempotencyKey: "idem-auth-checkout-1",
      customerName: "Test Customer",
      phone: "01700000000",
      email: "test@example.com",
      address: "House 1",
      notes: "",
    });
    assert.equal(calls[1]?.url, "/api/customer/orders");
    assert.equal(calls[1]?.init?.credentials, "same-origin");

    setCustomerCartAuthenticated(false);
    await quoteOrder({
      source: "cart",
      district: "Dhaka",
      area: "Mirpur",
    });
    assert.match(calls[2]?.url ?? "", /\/api\/v1\/orders\/quote$/);

    await placeOrder({
      source: "cart",
      district: "Dhaka",
      area: "Mirpur",
      idempotencyKey: "idem-guest-checkout-1",
      customerName: "Guest Customer",
      phone: "01700000001",
      email: "guest@example.com",
      address: "House 2",
      notes: "",
    });
    assert.match(calls[3]?.url ?? "", /\/api\/v1\/orders$/);
  } finally {
    setCustomerCartAuthenticated(false);
    globalThis.fetch = originalFetch;
  }
});

test("P0: CheckoutFormProvider waits for customer auth hydration and BFF order routes exist", () => {
  const ctxSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/checkout/_components/checkout-form-context.tsx"),
    "utf8",
  );
  assert.match(ctxSrc, /isLoading:\s*authLoading/);
  assert.match(ctxSrc, /if\s*\(source === "cart" && authLoading\)\s*return;/);
  assert.match(ctxSrc, /cartSyncVersion/);

  const quoteRouteSrc = fs.readFileSync(
    path.join(ROOT, "app/api/customer/orders/quote/route.ts"),
    "utf8",
  );
  assert.match(quoteRouteSrc, /proxyCustomerRequest\(\s*["']\/api\/v1\/orders\/quote["']/);
  assert.match(quoteRouteSrc, /proxyGuestFallbackRequest\(\s*["']\/api\/v1\/orders\/quote["']/);

  const ordersRouteSrc = fs.readFileSync(
    path.join(ROOT, "app/api/customer/orders/route.ts"),
    "utf8",
  );
  assert.match(ordersRouteSrc, /export async function POST/);
  assert.match(ordersRouteSrc, /proxyCustomerRequest\(["']\/api\/v1\/orders["']/);
  assert.match(ordersRouteSrc, /forwardClientContextHeaders\(request\)/);
  assert.match(quoteRouteSrc, /forwardClientContextHeaders\(request\)/);
});

test("P0: /dropshipper/apply page is a Server Component reading Turnstile sitekey at runtime", () => {
  const pageSrc = fs.readFileSync(
    path.join(ROOT, "app/dropshipper/apply/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    pageSrc,
    /^["']use client["']/m,
    "/dropshipper/apply/page.tsx must be a Server Component",
  );
  assert.match(pageSrc, /await connection\(\)/);
  assert.match(pageSrc, /readTurnstileSiteKey\(\)/);
  assert.match(pageSrc, /turnstileSiteKey=\{turnstileSiteKey\}/);

  const formSrc = fs.readFileSync(
    path.join(ROOT, "app/dropshipper/apply/_components/dropshipper-apply-form.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    formSrc,
    /process\.env\.NEXT_PUBLIC_TURNSTILE_SITE_KEY/,
    "DropshipperApplyForm must not read static NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  );
  assert.match(formSrc, /turnstileSiteKey\s*=\s*""/);
});

test("P0: forwardClientContextHeaders trusts only CF-Connecting-IP (mirrored to X-Forwarded-For) and User-Agent, dropping spoofed client IP headers", () => {
  // With CF-Connecting-IP present, spoofed X-Forwarded-For and X-Real-IP must be ignored/overwritten.
  const withCfAndSpoof = new Request("https://implesiamart.com/api/customer/orders", {
    method: "POST",
    headers: {
      "cf-connecting-ip": "203.0.113.42",
      "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      "x-real-ip": "9.9.9.9",
      "user-agent": "Mozilla/5.0 ImplesiaTest/1.0",
    },
  });
  assert.deepEqual(forwardClientContextHeaders(withCfAndSpoof), {
    "CF-Connecting-IP": "203.0.113.42",
    "X-Forwarded-For": "203.0.113.42",
    "User-Agent": "Mozilla/5.0 ImplesiaTest/1.0",
  });

  // Without CF-Connecting-IP, client-supplied X-Forwarded-For and X-Real-IP must be dropped completely.
  const spoofOnly = new Request("https://implesiamart.com/api/customer/orders/quote", {
    method: "POST",
    headers: {
      "x-forwarded-for": "1.2.3.4",
      "x-real-ip": "5.6.7.8",
      "user-agent": "Mozilla/5.0 ImplesiaTest/1.0",
    },
  });
  assert.deepEqual(forwardClientContextHeaders(spoofOnly), {
    "User-Agent": "Mozilla/5.0 ImplesiaTest/1.0",
  });

  const emptyReq = new Request("https://implesiamart.com/api/customer/orders/quote", {
    method: "POST",
  });
  assert.deepEqual(forwardClientContextHeaders(emptyReq), {});
});

test("P0: /api/customer/orders and /api/customer/orders/quote route handlers return 403 for cross-origin and missing-origin requests", async () => {
  const crossOriginOrderPost = new Request("https://implesiamart.com/api/customer/orders", {
    method: "POST",
    headers: {
      host: "implesiamart.com",
      origin: "https://evil.example",
    },
    body: JSON.stringify({ source: "cart" }),
  });
  const orderPostRes = await postCustomerOrdersRoute(crossOriginOrderPost);
  assert.equal(orderPostRes.status, 403);
  assert.equal(orderPostRes.headers.get("cache-control"), "no-store");

  const missingOriginOrderPost = new Request("https://implesiamart.com/api/customer/orders", {
    method: "POST",
    headers: { host: "implesiamart.com" },
    body: JSON.stringify({ source: "cart" }),
  });
  const missingOriginOrderRes = await postCustomerOrdersRoute(missingOriginOrderPost);
  assert.equal(missingOriginOrderRes.status, 403);

  const crossOriginQuotePost = new Request("https://implesiamart.com/api/customer/orders/quote", {
    method: "POST",
    headers: {
      host: "implesiamart.com",
      origin: "https://evil.example",
    },
    body: JSON.stringify({ source: "cart" }),
  });
  const quotePostRes = await postCustomerOrdersQuoteRoute(crossOriginQuotePost);
  assert.equal(quotePostRes.status, 403);
  assert.equal(quotePostRes.headers.get("cache-control"), "no-store");

  const missingOriginQuotePost = new Request("https://implesiamart.com/api/customer/orders/quote", {
    method: "POST",
    headers: { host: "implesiamart.com" },
    body: JSON.stringify({ source: "cart" }),
  });
  const missingOriginQuoteRes = await postCustomerOrdersQuoteRoute(missingOriginQuotePost);
  assert.equal(missingOriginQuoteRes.status, 403);

  const crossOriginOrderGet = new Request("https://implesiamart.com/api/customer/orders", {
    method: "GET",
    headers: {
      host: "implesiamart.com",
      origin: "https://evil.example",
    },
  });
  const orderGetRes = await getCustomerOrdersRoute(crossOriginOrderGet);
  assert.equal(orderGetRes.status, 403);
  assert.equal(orderGetRes.headers.get("cache-control"), "no-store");
});

function makeFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

test("P0: isJwtExpiredOrExpiring and resolveCustomerAccessToken proactively rotate expired/expiring JWTs", async () => {
  const nowSec = 1_800_000_000;
  const freshJwt = makeFakeJwt({ sub: "u1", exp: nowSec + 300 });
  const expiringJwt = makeFakeJwt({ sub: "u1", exp: nowSec + 20 });
  const expiredJwt = makeFakeJwt({ sub: "u1", exp: nowSec - 60 });
  const noExpJwt = makeFakeJwt({ sub: "u1" });

  assert.equal(isJwtExpiredOrExpiring(freshJwt, nowSec), false);
  assert.equal(isJwtExpiredOrExpiring(expiringJwt, nowSec), true);
  assert.equal(isJwtExpiredOrExpiring(expiredJwt, nowSec), true);
  assert.equal(isJwtExpiredOrExpiring(noExpJwt, nowSec), true);
  assert.equal(isJwtExpiredOrExpiring("not-a-jwt", nowSec), true);

  // Fresh access token: returns immediately without calling rotate.
  let rotateCalls = 0;
  const freshRes = await resolveCustomerAccessToken(
    freshJwt,
    "refresh-tok",
    async () => {
      rotateCalls += 1;
      return { access: "new-access", refresh: "new-refresh" };
    },
    nowSec,
  );
  assert.equal(rotateCalls, 0);
  assert.equal(freshRes.access, freshJwt);
  assert.equal(freshRes.rotated, null);

  // Expired access token + valid refresh token: proactively rotates BEFORE upstream call.
  const rotatedJwt = makeFakeJwt({ sub: "u1", exp: nowSec + 900 });
  const rotatedRes = await resolveCustomerAccessToken(
    expiredJwt,
    "refresh-tok-1",
    async (rt) => {
      rotateCalls += 1;
      assert.equal(rt, "refresh-tok-1");
      return { access: rotatedJwt, refresh: "refresh-tok-2" };
    },
    nowSec,
  );
  assert.equal(rotateCalls, 1);
  assert.equal(rotatedRes.access, rotatedJwt);
  assert.deepEqual(rotatedRes.rotated, {
    access: rotatedJwt,
    refresh: "refresh-tok-2",
  });

  // Expiring-soon access token (within 30s skew) also proactively rotates.
  const skewRes = await resolveCustomerAccessToken(
    expiringJwt,
    "refresh-tok-2",
    async () => ({ access: rotatedJwt, refresh: "refresh-tok-3" }),
    nowSec,
  );
  assert.equal(skewRes.access, rotatedJwt);
  assert.equal(skewRes.rotated?.refresh, "refresh-tok-3");

  // Expired access token + failed rotation: omits stale access token so upstream treats cleanly.
  const failedRes = await resolveCustomerAccessToken(
    expiredJwt,
    "revoked-refresh",
    async () => null,
    nowSec,
  );
  assert.equal(failedRes.access, null);
  assert.equal(failedRes.rotated, null);

  // Expired access token + no refresh token: omits stale access token.
  const noRefreshRes = await resolveCustomerAccessToken(
    expiredJwt,
    null,
    async () => ({ access: rotatedJwt, refresh: "unused" }),
    nowSec,
  );
  assert.equal(noRefreshRes.access, null);
  assert.equal(noRefreshRes.rotated, null);
});

test("P0: /forgot-password reads Turnstile sitekey at runtime and /api/customer/forgot-password uses forwardClientContextHeaders", async () => {
  const pageSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/forgot-password/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    pageSrc,
    /^["']use client["']/m,
    "/forgot-password/page.tsx must be a Server Component",
  );
  assert.match(pageSrc, /await connection\(\)/);
  assert.match(pageSrc, /readTurnstileSiteKey\(\)/);
  assert.match(pageSrc, /turnstileSiteKey=\{turnstileSiteKey\}/);

  const formSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/forgot-password/_components/forgot-password-form.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    formSrc,
    /process\.env\.NEXT_PUBLIC_TURNSTILE_SITE_KEY/,
    "ForgotPasswordForm must not read static NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  );
  assert.match(formSrc, /turnstileSiteKey\s*=\s*""/);

  const routeSrc = fs.readFileSync(
    path.join(ROOT, "app/api/customer/forgot-password/route.ts"),
    "utf8",
  );
  assert.match(routeSrc, /forwardClientContextHeaders\(request\)/);
  assert.doesNotMatch(routeSrc, /request\.headers\.get\(["']x-forwarded-for["']\)/i);

  // Verify real handler rejects cross-origin with 403 and forwards only CF-Connecting-IP (never spoofed XFF).
  const crossOriginRes = await postForgotPasswordRoute(
    new Request("https://implesiamart.com/api/customer/forgot-password", {
      method: "POST",
      headers: { host: "implesiamart.com", origin: "https://evil.example" },
      body: JSON.stringify({ identifier: "01700000000" }),
    }),
  );
  assert.equal(crossOriginRes.status, 403);

  const originalFetch = globalThis.fetch;
  let capturedHeaders: Record<string, string> = {};
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const okRes = await postForgotPasswordRoute(
      new Request("https://implesiamart.com/api/customer/forgot-password", {
        method: "POST",
        headers: {
          host: "implesiamart.com",
          origin: "https://implesiamart.com",
          "cf-connecting-ip": "198.51.100.7",
          "x-forwarded-for": "1.2.3.4",
          "user-agent": "ImplesiaForgotTest/1.0",
        },
        body: JSON.stringify({ identifier: "01700000000" }),
      }),
    );
    assert.equal(okRes.status, 200);
    assert.equal(capturedHeaders["CF-Connecting-IP"], "198.51.100.7");
    assert.equal(capturedHeaders["X-Forwarded-For"], "198.51.100.7");
    assert.equal(capturedHeaders["User-Agent"], "ImplesiaForgotTest/1.0");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

