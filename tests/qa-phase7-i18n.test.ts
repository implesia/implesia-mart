import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  cookieHeader,
  parseLocale,
  storefrontLangCookieName,
} from "@/lib/i18n/locale";
import { phraseBn, phraseEn } from "@/lib/i18n/phrases";
import { phrase } from "@/lib/i18n/translate";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";

const ROOT = process.cwd();

test("B-10: storefront cookie name is scoped per store slug and formats cookie header", () => {
  const nameA = storefrontLangCookieName("qa-test-shop");
  const nameB = storefrontLangCookieName("other-shop");
  assert.notEqual(nameA, nameB);
  assert.equal(nameA, "im_lang_store_qa-test-shop");
  assert.ok(cookieHeader(nameA, "en").startsWith("im_lang_store_qa-test-shop=en;"));
  assert.equal(parseLocale("bn"), "bn");
  assert.equal(parseLocale("en"), "en");
  assert.equal(parseLocale("fr"), null);
});

test("B-10: parseApiErrorBody picks message_bn when locale is bn and message when en", () => {
  const body = {
    error: {
      code: "plan_limit_reached",
      message: "Your plan limit has been reached.",
      message_bn: "আপনার প্ল্যানের সীমা পূর্ণ হয়ে গেছে।",
    },
  };

  const en = parseApiErrorBody(body, "Fallback", "en");
  assert.equal(en.code, "plan_limit_reached");
  assert.equal(en.message, "Your plan limit has been reached.");

  const bn = parseApiErrorBody(body, "Fallback", "bn");
  assert.equal(bn.code, "plan_limit_reached");
  assert.equal(bn.message, "আপনার প্ল্যানের সীমা পূর্ণ হয়ে গেছে।");
});

test("B-10: checkout & storefront key phrases render natural Bangla and English", () => {
  const expected: Record<string, string> = {
    "Order Number": "অর্ডার নম্বর",
    "Delivery Charge": "ডেলিভারি চার্জ",
    "Total Payable": "মোট প্রদেয়",
    "Cash on Delivery Checkout": "ক্যাশ অন ডেলিভারি চেকআউট",
    "Proceed to Checkout (COD)": "চেকআউট করুন (COD)",
    "Track Your Order": "আপনার অর্ডার ট্র্যাক করুন",
    "Store Domain": "স্টোর ডোমেইন",
    "Store Pages": "স্টোর পেজসমূহ",
    "Customize Store": "স্টোর কাস্টমাইজ করুন",
  };

  for (const [en, bn] of Object.entries(expected)) {
    assert.equal(phrase("en", en), en, `EN mismatch for ${en}`);
    assert.equal(phrase("bn", en), bn, `BN mismatch for ${en}`);
    assert.ok(en in phraseEn, `Missing phraseEn key: ${en}`);
    assert.ok(en in phraseBn, `Missing phraseBn key: ${en}`);
  }
});

test("B-10: every tx() call in localized storefront & dashboard files has both EN and BN phrases", () => {
  const files = [
    "app/dropshipper/settings/page.tsx",
    "app/dropshipper/storefront/domain/page.tsx",
    "app/dropshipper/storefront/customize/page.tsx",
    "app/dropshipper/storefront/pages/page.tsx",
    "app/s/[slug]/_components/store-chrome.tsx",
    "app/s/[slug]/_components/store-cart-context.tsx",
    "app/s/[slug]/_components/store-error-view.tsx",
    "app/s/[slug]/_components/store-static-pages.tsx",
    "app/s/[slug]/_components/section-renderer.tsx",
    "app/s/[slug]/error.tsx",
    "app/s/[slug]/checkout/_components/store-checkout-view.tsx",
    "app/s/[slug]/order-status/_components/store-order-status-view.tsx",
    "app/s/[slug]/contact/_components/store-contact-view.tsx",
    "app/s/[slug]/warranty-claim/_components/store-warranty-claim-view.tsx",
    "app/s/[slug]/products/_components/store-products-catalog.tsx",
    "app/s/[slug]/products/[productSlug]/_components/store-product-detail.tsx",
    "app/s/[slug]/lp/[productSlug]/_components/landing-funnel-view.tsx",
  ];

  const missingBn: string[] = [];
  const txRegex = /tx\(\s*"([^"]+)"\s*\)/g;

  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const m of content.matchAll(txRegex)) {
      const key = m[1];
      if (!(key in phraseBn)) {
        missingBn.push(`${rel}: ${key}`);
      }
    }
  }

  assert.deepEqual(missingBn, [], `Missing phraseBn entries:\n${missingBn.join("\n")}`);
});

test("B-10: storefront layout preserves ISR (no server cookies/headers) and mounts I18nProvider", () => {
  const layoutSrc = fs.readFileSync(path.join(ROOT, "app/s/[slug]/layout.tsx"), "utf8");
  assert.ok(!layoutSrc.includes("next/headers"), "layout.tsx must not import next/headers (breaks ISR)");
  assert.ok(layoutSrc.includes('surface="storefront"'), "layout.tsx must mount storefront I18nProvider");
  assert.ok(layoutSrc.includes("storeSlug={store.slug}"), "layout.tsx must pass storeSlug to I18nProvider");
  assert.ok(layoutSrc.includes("lang={initialLocale}"), "layout.tsx must set lang attribute");
});

test("QA Dashboard i18n: Domain, Customize, and Error views have no unconditional Bangla-only or mixed literals", () => {
  const domainSrc = fs.readFileSync(
    path.join(ROOT, "app/dropshipper/storefront/domain/page.tsx"),
    "utf8",
  );
  assert.ok(!domainSrc.includes("স্টোর ডোমেইন (Store Domain)"), "Domain title must not be mixed");
  assert.ok(!domainSrc.includes("প্রাইমারি (Primary)"), "Primary badge must not be mixed");
  assert.ok(
    !domainSrc.includes("${chip.labelBn} (${chip.labelEn})"),
    "Domain status chip must not render mixed BN (EN)",
  );

  const customizeSrc = fs.readFileSync(
    path.join(ROOT, "app/dropshipper/storefront/customize/page.tsx"),
    "utf8",
  );
  assert.ok(
    !customizeSrc.includes("{spec.label_bn}"),
    "Customize picker must switch between spec.label_bn and spec.label_en",
  );
  assert.ok(
    !customizeSrc.includes("{tpl.name_bn} ({tpl.name_en})"),
    "Customize template list must not render mixed BN (EN)",
  );

  const errorViewSrc = fs.readFileSync(
    path.join(ROOT, "app/s/[slug]/_components/store-error-view.tsx"),
    "utf8",
  );
  assert.ok(
    !errorViewSrc.includes("আবার চেষ্টা করুন / Try Again"),
    "StoreErrorView must not render mixed BN / EN button",
  );
});
