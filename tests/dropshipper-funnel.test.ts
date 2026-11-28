import assert from "node:assert/strict";
import test from "node:test";

import {
  buildFunnelOrderPayload,
  buildFunnelQuotePayload,
  evaluateIncompleteCapture,
  isStoreFeatureAllowed,
  normalizeBdPhone,
  resolveStoreNavHref,
} from "@/lib/dropshipper-storefront/funnel";

test("normalizeBdPhone validates and normalizes 11-digit Bangladesh mobile numbers", () => {
  assert.equal(normalizeBdPhone("01712345678"), "01712345678");
  assert.equal(normalizeBdPhone("+8801812-345678"), "01812345678");
  assert.equal(normalizeBdPhone("8801912345678"), "01912345678");
  assert.equal(normalizeBdPhone("01112345678"), null); // invalid operator prefix
  assert.equal(normalizeBdPhone("0171234"), null); // too short
});

test("evaluateIncompleteCapture triggers only on valid 11-digit BD phone and dedupes repeats", () => {
  const short = evaluateIncompleteCapture({
    phone: "01712",
    customerName: "Rahim",
    district: "Dhaka",
    itemsCount: 1,
    lastCapturedKey: "",
  });
  assert.equal(short.shouldCapture, false);

  const first = evaluateIncompleteCapture({
    phone: "+880 1712-345678",
    customerName: "Rahim",
    district: "Dhaka",
    itemsCount: 2,
    lastCapturedKey: "",
  });
  assert.equal(first.shouldCapture, true);
  assert.equal(first.normalizedPhone, "01712345678");

  const repeat = evaluateIncompleteCapture({
    phone: "01712345678",
    customerName: "Rahim",
    district: "Dhaka",
    itemsCount: 2,
    lastCapturedKey: first.dedupeKey,
  });
  assert.equal(repeat.shouldCapture, false);

  const emptyCart = evaluateIncompleteCapture({
    phone: "01712345678",
    customerName: "Rahim",
    district: "Dhaka",
    itemsCount: 0,
    lastCapturedKey: "",
  });
  assert.equal(emptyCart.shouldCapture, false);
});

test("buildFunnelQuotePayload and buildFunnelOrderPayload preserve external source_type and clamp qty", () => {
  const quote = buildFunnelQuotePayload({
    productId: "prod-ext-1",
    sourceType: "external",
    variantId: null,
    quantity: 0,
    district: "  Sylhet ",
    area: " Zindabazar ",
  });
  assert.equal(quote.items[0]?.source_type, "external");
  assert.equal(quote.items[0]?.quantity, 1);
  assert.equal(quote.district, "Sylhet");
  assert.equal(quote.area, "Zindabazar");

  const order = buildFunnelOrderPayload({
    productId: "prod-imp-1",
    sourceType: "implesia",
    variantId: "var-1",
    quantity: 3,
    customerName: "  Karim Uddin ",
    phone: "+8801711223344",
    district: "Dhaka",
    address: "House 10, Road 5, Dhanmondi",
  });
  assert.equal(order.customer_name, "Karim Uddin");
  assert.equal(order.phone, "01711223344");
  assert.equal(order.items[0]?.variant_id, "var-1");
});

test("isStoreFeatureAllowed enforces plan feature gates and defaults safely to false", () => {
  assert.equal(isStoreFeatureAllowed({}, "allow_landing_funnel"), false);
  assert.equal(
    isStoreFeatureAllowed(
      {
        plan_features: {
          plan_slug: "starter",
          plan_name: "Starter",
          allow_landing_funnel: false,
          allow_incomplete_recovery: false,
          allow_capi_and_gtm: false,
          allow_custom_domain: false,
          hide_powered_by: false,
        },
      },
      "allow_landing_funnel",
    ),
    false,
  );
  assert.equal(
    isStoreFeatureAllowed(
      {
        plan_features: {
          plan_slug: "business",
          plan_name: "Business",
          allow_landing_funnel: true,
          allow_incomplete_recovery: true,
          allow_capi_and_gtm: true,
          allow_custom_domain: true,
          hide_powered_by: true,
        },
      },
      "hide_powered_by",
    ),
    true,
  );
});

test("resolveStoreNavHref maps partner CMS links to safe store-scoped URLs", () => {
  assert.equal(resolveStoreNavHref("urban-shop", "#about"), "/s/urban-shop/about");
  assert.equal(resolveStoreNavHref("urban-shop", "#faq"), "/s/urban-shop/faqs");
  assert.equal(resolveStoreNavHref("urban-shop", "#returns"), "/s/urban-shop/policies");
  assert.equal(resolveStoreNavHref("urban-shop", "#products"), "/s/urban-shop#all-products");
  assert.equal(resolveStoreNavHref("urban-shop", "javascript:alert(1)"), "/s/urban-shop");
});
