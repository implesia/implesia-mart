import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { selectVisibleTierOffers } from "@/app/(client)/products/_lib/tier-display";
import {
  filterAssignableStaffUsers,
  isPartnerSupportSubject,
  resolveConversationSubject,
} from "@/lib/mart-api/communication";
import { priceLine, tierOffers, type ProductPricing } from "@/lib/mart-api/pricing";

const ROOT = process.cwd();

test("Bug 1: filterAssignableStaffUsers excludes dropshippers, customers, and inactive users", () => {
  const mixed = [
    { id: "1", fullName: "Super Admin", role: "superadmin", isActive: true },
    { id: "2", fullName: "Support Agent", role: "editor", isActive: true },
    { id: "3", fullName: "Custom Ops", role: "ops_manager", isActive: true },
    { id: "4", fullName: "QA Test Dropshipper", role: "dropshipper", isActive: true },
    { id: "5", fullName: "Regular Customer", role: "customer", isActive: true },
    { id: "6", fullName: "Inactive Staff", role: "viewer", isActive: false },
  ];
  const assignable = filterAssignableStaffUsers(mixed);
  assert.deepEqual(
    assignable.map((u) => u.id),
    ["1", "2", "3"],
  );

  const wsSrc = fs.readFileSync(
    path.join(ROOT, "app/admin/communication/_components/admin-communication-workspace.tsx"),
    "utf8",
  );
  assert.match(wsSrc, /fetchAdminUsers\(\{\s*role:\s*"staff",\s*isActive:\s*true/);
  assert.match(wsSrc, /filterAssignableStaffUsers\(res\.items\)/);
});

test("Bug 2: product tier display starts at the true minimum threshold and matches cart discount math", () => {
  const defaultPricing: ProductPricing = {
    regularPrice: 986,
    sellingPrice: 986,
    basePercent: 0,
    maxPercent: 90,
    tiers: [
      { minQuantity: 2, extraPercent: 0.25 },
      { minQuantity: 3, extraPercent: 0.5 },
      { minQuantity: 4, extraPercent: 0.75 },
      { minQuantity: 5, extraPercent: 1 },
      { minQuantity: 6, extraPercent: 1.25 },
      { minQuantity: 7, extraPercent: 1.5 },
      { minQuantity: 8, extraPercent: 2 },
    ],
  };

  const offers = tierOffers(defaultPricing, 20);
  const collapsed = selectVisibleTierOffers(offers, false);
  assert.equal(collapsed.visible.length, 2);
  // First visible tier MUST be quantity 2 (the actual cart starting threshold), never 7.
  assert.equal(collapsed.visible[0]?.quantity, 2);
  assert.equal(collapsed.visible[1]?.quantity, 8);
  assert.equal(collapsed.hiddenCount, 5);

  // Qty 1 (below min tier 2) gets 0% / 0 taka discount.
  const qty1 = priceLine({
    regular: 986,
    price: 986,
    basePercent: 0,
    quantity: 1,
    tiers: defaultPricing.tiers,
    maxPercent: 90,
  });
  assert.equal(qty1.quantityPercent, 0);
  assert.equal(qty1.discountAmount, 0);
  assert.equal(qty1.lineTotal, 986);

  // Qty 2 matches backend rounding: 2 * 986 = 1972 -> ceil(1972 * 0.9975) = 1968 (-4).
  const qty2 = priceLine({
    regular: 986,
    price: 986,
    basePercent: 0,
    quantity: 2,
    tiers: defaultPricing.tiers,
    maxPercent: 90,
  });
  assert.equal(qty2.quantityPercent, 0.25);
  assert.equal(qty2.lineTotal, 1968);
  assert.equal(qty2.discountAmount, 4);

  // Custom tier starting at 7: qty 2..6 must get 0% discount.
  const customTiers = [
    { minQuantity: 7, extraPercent: 1.5 },
    { minQuantity: 8, extraPercent: 2 },
  ];
  for (const qty of [1, 2, 6]) {
    const line = priceLine({
      regular: 986,
      price: 986,
      basePercent: 0,
      quantity: qty,
      tiers: customTiers,
      maxPercent: 90,
    });
    assert.equal(line.quantityPercent, 0);
    assert.equal(line.discountAmount, 0);
    assert.equal(line.lineTotal, 986 * qty);
  }
});

test("Bug 3: support chat titles and channel lookups stay scoped to customer_support vs dropshipper_support", () => {
  assert.equal(isPartnerSupportSubject("QA Test Shop — Partner Support"), true);
  assert.equal(isPartnerSupportSubject("Live Storefront Support"), false);

  assert.equal(
    resolveConversationSubject({
      type: "customer_support",
      subject: "QA Test Shop — Partner Support",
    }),
    "Support Conversation",
  );
  assert.equal(
    resolveConversationSubject({
      type: "customer_support",
      subject: "Live Storefront Support",
    }),
    "Live Storefront Support",
  );
  assert.equal(
    resolveConversationSubject({
      type: "dropshipper_support",
      subject: "QA Test Shop — Partner Support",
    }),
    "QA Test Shop — Partner Support",
  );

  const widgetSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/_components/common/support-chat-widget.tsx"),
    "utf8",
  );
  assert.match(widgetSrc, /listCustomerConversations\(1,\s*10,\s*"customer_support"\)/);
  assert.match(widgetSrc, /type:\s*"customer_support"/);
  assert.match(widgetSrc, /resolveConversationSubject\(conversation\)/);

  const partnerSrc = fs.readFileSync(
    path.join(ROOT, "app/dropshipper/messages/page.tsx"),
    "utf8",
  );
  assert.match(partnerSrc, /listCustomerConversations\(1,\s*50,\s*"dropshipper_support"\)/);
  assert.doesNotMatch(partnerSrc, /item\.type === "customer_support"/);
});
