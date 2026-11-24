import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { ORDER_UNAVAILABLE_MESSAGE, placeOrder, resetOrderPricingMode } from "../lib/mart-api/orders.ts";
import { MartApiError } from "../lib/mart-api/products.ts";
import {
  TURNSTILE_TOKEN_FIELD,
  checkoutTurnstileOptions,
  readTurnstileSiteKey,
  turnstileAfterFailure,
  turnstileRequestFields,
  turnstileWidgetSize,
} from "../lib/turnstile.ts";

const realFetch = globalThis.fetch;
const env = process.env as Record<string, string | undefined>;
const savedNodeEnv = env.NODE_ENV;

const orderInput = {
  source: "direct" as const,
  district: "Dhaka",
  area: "Dhanmondi",
  items: [
    {
      productId: "11111111-1111-4111-8111-111111111111",
      variantId: null,
      quantity: 1,
      selection: [],
    },
  ],
  idempotencyKey: "checkout-key-1",
  customerName: "Rahim",
  phone: "01712345678",
  email: "",
  address: "House 1, Road 2",
  notes: "",
  payment: { method: "cod" as const },
};

afterEach(() => {
  globalThis.fetch = realFetch;
  resetOrderPricingMode();
  if (savedNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = savedNodeEnv;
});

test("site key is trimmed, and an empty key is off", () => {
  assert.equal(readTurnstileSiteKey({}), "");
  assert.equal(readTurnstileSiteKey({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "  " }), "");
  assert.equal(
    readTurnstileSiteKey({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: " 1x00000000000000000000AA " }),
    "1x00000000000000000000AA",
  );
});

test("order body includes turnstile_token only when a token exists", () => {
  assert.deepEqual(turnstileRequestFields(null), {});
  assert.deepEqual(turnstileRequestFields(undefined), {});
  assert.deepEqual(turnstileRequestFields("  "), {});
  assert.deepEqual(turnstileRequestFields("  token-1  "), {
    [TURNSTILE_TOKEN_FIELD]: "token-1",
  });
});

test("a failed submit or an expired token clears it and resets that widget", () => {
  assert.deepEqual(turnstileAfterFailure("widget-1"), {
    token: "",
    resetWidgetId: "widget-1",
  });
  assert.deepEqual(turnstileAfterFailure("  "), {
    token: "",
    resetWidgetId: null,
  });
  assert.deepEqual(turnstileAfterFailure(null), {
    token: "",
    resetWidgetId: null,
  });
});

test("checkout widget stays light, interaction-only, and inside a narrow card", () => {
  assert.equal(turnstileWidgetSize(360), "flexible");
  assert.equal(turnstileWidgetSize(300), "flexible");
  assert.equal(turnstileWidgetSize(299), "compact");
  assert.equal(turnstileWidgetSize(0), "flexible");
  const options = checkoutTurnstileOptions({
    siteKey: "site-key",
    containerWidth: 280,
  });
  assert.equal(options.sitekey, "site-key");
  assert.equal(options.action, "checkout");
  assert.equal(options.theme, "light");
  assert.equal(options.appearance, "interaction-only");
  assert.equal(options.size, "compact");
  assert.equal(options["refresh-expired"], "manual");
});

test("placeOrder sends the token and keeps Idempotency-Key; a 400 message is kept", async () => {
  env.NODE_ENV = "production";
  const seen: { url: string; body: Record<string, unknown>; idempotency: string | null }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    seen.push({
      url: String(input),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      idempotency: headers.get("Idempotency-Key"),
    });
    return new Response(
      JSON.stringify({
        error: { message: "নিরাপত্তা যাচাই ব্যর্থ হয়েছে, আবার চেষ্টা করুন" },
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  await assert.rejects(
    placeOrder({ ...orderInput, turnstileToken: " token-1 " }),
    (error: unknown) => {
      assert.ok(error instanceof MartApiError);
      assert.equal(error.message, "নিরাপত্তা যাচাই ব্যর্থ হয়েছে, আবার চেষ্টা করুন");
      assert.notEqual(error.message, ORDER_UNAVAILABLE_MESSAGE);
      return true;
    },
  );
  assert.equal(seen.length, 1);
  assert.match(seen[0]!.url, /\/api\/v1\/orders$/);
  assert.equal(seen[0]!.idempotency, "checkout-key-1");
  assert.equal(seen[0]!.body.turnstile_token, "token-1");
  assert.equal(seen[0]!.body.customer_name, "Rahim");

  seen.length = 0;
  await assert.rejects(placeOrder(orderInput), MartApiError);
  assert.equal("turnstile_token" in seen[0]!.body, false);
  assert.equal(seen[0]!.idempotency, "checkout-key-1");
});
