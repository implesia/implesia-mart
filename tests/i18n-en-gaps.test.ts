import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { checkoutCopy } from "@/app/(client)/_data/checkout/checkout";
import { DEFAULT_FOOTER } from "@/lib/footer-view";
import { phrase } from "@/lib/i18n/translate";
import { maxQuantityText } from "@/lib/mart-api/pricing";

const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;

const UPDATED_COMPONENTS = [
  "app/(client)/_components/cart/cart-drawer.tsx",
  "app/(client)/_components/common/footer.tsx",
  "app/(client)/products/_components/product-breadcrumbs.tsx",
  "app/(client)/checkout/_components/checkout-page-header.tsx",
  "app/(client)/checkout/_components/checkout-view.tsx",
  "app/(client)/checkout/_components/checkout-mobile-nav.tsx",
  "app/(client)/checkout/_components/checkout-place-order-button.tsx",
  "app/(client)/checkout/_components/checkout-coupon.tsx",
  "app/(client)/checkout/_components/checkout-shipping-form.tsx",
  "app/(client)/checkout/_components/checkout-payment-method.tsx",
  "app/(client)/checkout/_components/checkout-order-summary.tsx",
  "app/(client)/checkout/_components/checkout-success.tsx",
  "app/(client)/dashboard/_components/dashboard-ui.tsx",
  "app/(client)/dashboard/page.tsx",
  "app/not-found.tsx",
  "app/admin/not-found.tsx",
] as const;

const EXTRA_KEYS = [
  // Dashboard status badges (data table)
  "নতুন অর্ডার",
  "কনফার্মড",
  "প্যাকিং সম্পন্ন",
  "ডেলিভারির পথে",
  "ডেলিভার্ড",
  "বাতিল",
  "রিটার্নড",
  "তথ্য লোড করা যায়নি",

  // Checkout validation & error states
  "এই এলাকায় এখন ডেলিভারি বন্ধ।",
  "এক বা একাধিক পণ্য এখন কেনা যাচ্ছে না।",
  "অনুগ্রহ করে প্রয়োজনীয় তথ্যগুলো সঠিকভাবে পূরণ করুন।",
] as const;

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
  return out;
}

test("i18n EN gaps: every tx(...) literal across updated components translates to English in EN mode", () => {
  const root = process.cwd();
  for (const rel of UPDATED_COMPONENTS) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    for (const match of src.matchAll(/\btx\(\s*"([^"]+)"\s*\)/g)) {
      const key = match[1];
      if (!BENGALI_CHAR_RE.test(key)) continue;
      const en = phrase("en", key);
      assert.ok(
        en.length > 0 && !BENGALI_CHAR_RE.test(en),
        `Missing EN translation in ${rel} for "${key}", got "${en}"`,
      );
    }
  }
});

test("i18n EN gaps: every checkoutCopy, DEFAULT_FOOTER, and dashboard status key translates in EN and BN", () => {
  for (const [k, value] of Object.entries(checkoutCopy)) {
    if (typeof value !== "string" || !BENGALI_CHAR_RE.test(value)) continue;
    const en = phrase("en", value);
    assert.ok(
      en.length > 0 && !BENGALI_CHAR_RE.test(en),
      `Missing EN translation for checkoutCopy.${k} ("${value}"), got "${en}"`,
    );
    assert.ok(phrase("bn", value).length > 0);
  }

  for (const value of collectStrings(DEFAULT_FOOTER)) {
    if (!BENGALI_CHAR_RE.test(value)) continue;
    const en = phrase("en", value);
    assert.ok(
      en.length > 0 && !BENGALI_CHAR_RE.test(en),
      `Missing EN translation for DEFAULT_FOOTER ("${value}"), got "${en}"`,
    );
    assert.ok(phrase("bn", value).length > 0);
  }

  for (const key of EXTRA_KEYS) {
    const en = phrase("en", key);
    assert.ok(
      en.length > 0 && !BENGALI_CHAR_RE.test(en),
      `Missing EN translation for "${key}", got "${en}"`,
    );
    assert.ok(phrase("bn", key).length > 0);
  }

  assert.equal(
    phrase("bn", "Calculated once district is selected"),
    "জেলা বেছে নিলে হিসাব হবে",
  );
  assert.equal(
    phrase("bn", "Unavailable in this area"),
    "এই এলাকায় ডেলিভারি বন্ধ",
  );
});

test("maxQuantityText formats cleanly in both EN and BN locales", () => {
  assert.equal(maxQuantityText(8, "en"), "Maximum 8 per order");
  assert.equal(maxQuantityText(8, "bn"), "সর্বোচ্চ ৮টি নেওয়া যাবে");
  assert.equal(maxQuantityText(8), "সর্বোচ্চ ৮টি নেওয়া যাবে");
});
