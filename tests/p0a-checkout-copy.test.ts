import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { checkoutCopy } from "@/app/(client)/_data/checkout/checkout";
import { faqsCopy } from "@/app/(client)/_data/faqs/faqs";
import { shippingReturnsCopy } from "@/app/(client)/_data/shipping/shipping-returns";
import {
  DELIVERY_ETA_SENTENCE_BN,
  DELIVERY_ETA_SENTENCE_EN,
  DELIVERY_ETA_SHORT_BN,
  DELIVERY_ETA_SHORT_EN,
  DELIVERY_TIME_DHAKA_BN,
  DELIVERY_TIME_OUTSIDE_BN,
} from "@/lib/delivery-copy";
import { buildDropshippingCopy } from "@/lib/dropshipper-storefront/dropshipping-copy";
import { buildFunnelOrderPayload } from "@/lib/dropshipper-storefront/funnel";
import { FALLBACK_ABOUT_DRESSES } from "@/lib/mart-api/about-dresses";
import { DEFAULT_KEYWORDS, DEFAULT_SHARE_IMAGE } from "@/lib/seo";

describe("Phase 0A-2 storefront Turnstile payload & honest copy", () => {
  it("merges turnstile_token into landing-funnel order payload only when non-empty", () => {
    const withToken = buildFunnelOrderPayload({
      productId: "prod-1",
      quantity: 2,
      customerName: "Rina",
      phone: "01711223344",
      district: "Dhaka",
      address: "House 1, Road 2",
      turnstileToken: "  cf-token-123  ",
    });
    assert.equal(withToken.turnstile_token, "cf-token-123");

    const withoutToken = buildFunnelOrderPayload({
      productId: "prod-1",
      quantity: 1,
      customerName: "Rina",
      phone: "01711223344",
      district: "Dhaka",
      address: "House 1, Road 2",
      turnstileToken: "   ",
    });
    assert.equal("turnstile_token" in withoutToken, false);
  });

  it("builds truthful public dropshipping copy from live settings with zero forbidden claims", () => {
    const copy = buildDropshippingCopy({
      enabled: true,
      registration_fee: 0,
      payout_unlock_days: 5,
      min_withdrawal_amount: 800,
      require_cod_reconciled: true,
      payout_methods: ["bkash", "nagad", "bank"],
    });

    // No duplicate brand suffix in page title
    assert.equal(/implesia mart/i.test(copy.metaTitle), false);

    // Live settings values are reflected accurately
    assert.match(copy.heroDescription, /5 days after delivery/i);
    assert.match(copy.heroDescription, /৳800/);
    assert.match(copy.heroDescription, /bKash, Nagad, Bank/);
    assert.match(copy.heroDescription, /KYC/i);
    assert.match(copy.heroDescription, /admin approval/i);
    assert.match(copy.heroDescription, /manual payout/i);
    assert.match(copy.heroDescription, /invoice and shipping label/i);

    // Combine all copy strings and verify zero false claims remain
    const allText = [
      copy.metaTitle,
      copy.metaDescription,
      copy.heroDescription,
      copy.pricingSubtitle,
      copy.bottomCtaSubtitle,
      ...copy.steps.flatMap((s) => [s.title, s.desc]),
      ...copy.highlights.flatMap((h) => [h.label, h.sub]),
      ...copy.faqs.flatMap((f) => [f.q, f.a]),
    ]
      .join(" ")
      .toLowerCase();

    for (const forbidden of [
      "instant",
      "automatic wallet payout",
      "automatic payout",
      "2 minutes",
      "in minutes",
      "fashion",
      "apparel",
      "your brand on every parcel",
    ]) {
      assert.equal(
        allText.includes(forbidden),
        false,
        `Forbidden claim found in dropshipping copy: "${forbidden}"`,
      );
    }
  });

  it("keeps delivery-time text aligned to Dhaka 24-48h and outside Dhaka 24-72h", () => {
    assert.equal(DELIVERY_TIME_DHAKA_BN, "২৪–৪৮ ঘণ্টা");
    assert.equal(DELIVERY_TIME_OUTSIDE_BN, "২৪–৭২ ঘণ্টা");
    assert.match(DELIVERY_ETA_SHORT_EN, /24–48h.*24–72h/);
    assert.match(DELIVERY_ETA_SENTENCE_EN, /24–48 hours.*24–72 hours/);
    assert.equal(checkoutCopy.deliveryEta, DELIVERY_ETA_SHORT_BN);

    const deliveryFaq = faqsCopy.items.find((i) => i.id === "delivery-time");
    assert.equal(deliveryFaq?.answer, DELIVERY_ETA_SENTENCE_BN);

    assert.deepEqual(
      shippingReturnsCopy.shipping.timelines.map((t) => t.value),
      [DELIVERY_TIME_DHAKA_BN, DELIVERY_TIME_OUTSIDE_BN],
    );
  });

  it("removes hardcoded custom-dress fallbacks and SEO leftovers", () => {
    assert.deepEqual(FALLBACK_ABOUT_DRESSES, []);
    assert.equal(DEFAULT_KEYWORDS.includes("কাস্টম ড্রেস"), false);
    assert.equal(/dress/i.test(DEFAULT_SHARE_IMAGE.alt ?? ""), false);
  });
});
