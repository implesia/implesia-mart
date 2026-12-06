import assert from "node:assert/strict";
import test from "node:test";

import { DROPSHIPPER_NAV_GROUPS } from "@/app/dropshipper/_config/nav";
import { phraseBn, phraseEn } from "@/lib/i18n/phrases";
import {
  buildBanglaFacebookCaption,
  buildWhatsAppShareText,
} from "@/lib/mart-api/dropshipper-portal-ux";

const LEGACY_PORTAL_ROUTES = [
  "/dropshipper",
  "/dropshipper/catalog",
  "/dropshipper/products",
  "/dropshipper/orders",
  "/dropshipper/orders/new",
  "/dropshipper/orders/incomplete",
  "/dropshipper/wallet",
  "/dropshipper/messages",
  "/dropshipper/storefront",
  "/dropshipper/storefront/customize",
  "/dropshipper/storefront/pages",
  "/dropshipper/storefront/navigation",
  "/dropshipper/storefront/domain",
  "/dropshipper/storefront/seo",
  "/dropshipper/analytics",
  "/dropshipper/products/new",
  "/dropshipper/billing",
  "/dropshipper/settings",
];

test("Phase 4B + Phase 11 nav keeps Core always visible, Online Store + More Tools collapsible", () => {
  assert.equal(DROPSHIPPER_NAV_GROUPS.length, 3);
  const [core, onlineStore, more] = DROPSHIPPER_NAV_GROUPS;
  assert.equal(core.id, "core");
  assert.equal(core.label, "Core");
  assert.equal(core.collapsible, false);

  assert.equal(onlineStore.id, "online_store");
  assert.equal(onlineStore.label, "Online Store");
  assert.equal(onlineStore.collapsible, true);

  assert.equal(more.id, "more");
  assert.equal(more.label, "More Tools");
  assert.equal(more.collapsible, true);
});

test("Phase 4B nav keeps every existing dropshipper portal route reachable", () => {
  const allHrefs = new Set(
    DROPSHIPPER_NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href)),
  );
  for (const route of LEGACY_PORTAL_ROUTES) {
    assert.ok(allHrefs.has(route), `Missing dropshipper portal route in nav: ${route}`);
  }
});

test("Share Kit captions format Taka with Western digits and include store link", () => {
  const fb = buildBanglaFacebookCaption({
    title: "TWS Wireless Earbuds Pro",
    price: 1290,
    storeUrl: "https://implesiamart.com/store/demo/products/tws-pro",
    shopName: "Demo Gadgets",
  });
  assert.ok(fb.includes("TWS Wireless Earbuds Pro"));
  assert.ok(fb.includes("৳1,290"));
  assert.ok(fb.includes("https://implesiamart.com/store/demo/products/tws-pro"));
  assert.ok(fb.includes("Demo Gadgets"));

  const wa = buildWhatsAppShareText({
    title: "TWS Wireless Earbuds Pro",
    price: 1290,
    storeUrl: "https://implesiamart.com/store/demo/products/tws-pro",
  });
  assert.ok(wa.includes("TWS Wireless Earbuds Pro"));
  assert.ok(wa.includes("৳1,290"));
  assert.ok(wa.includes("https://implesiamart.com/store/demo/products/tws-pro"));
});

test("Phase 4B EN and BN dictionaries include Core/More Tools and key portal UX labels", () => {
  assert.equal(phraseEn["Core"], "Core");
  assert.equal(phraseBn["Core"], "মূল");
  assert.equal(phraseEn["More Tools"], "More Tools");
  assert.equal(phraseBn["More Tools"], "আরও টুলস");

  const requiredKeys = [
    "Quick Start Checklist",
    "Add to my store",
    "Add Selected to Store",
    "Share Kit",
    "Auto Order Transfer:",
    "Bulk Confirm & Send",
    "Payment & Renewal History",
    "How Your Profit Unlocks",
    "Verified Payout Account",
    "Request Change",
  ];
  for (const key of requiredKeys) {
    assert.ok(phraseEn[key], `Missing EN phrase: ${key}`);
    assert.ok(phraseBn[key], `Missing BN phrase: ${key}`);
  }
});
