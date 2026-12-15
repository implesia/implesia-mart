import assert from "node:assert/strict";
import test from "node:test";

import {
  isDropshipperStatusRealtimeEvent,
  resolveApplyFormSubmit,
  validateDropshipperPayoutStep,
} from "@/lib/dropshipper/ux-helpers";
import { bn } from "@/lib/i18n/messages";
import { phrase } from "@/lib/i18n/translate";
import { primaryParticipant, type ConversationItem } from "@/lib/mart-api/communication";

test("Item 1: Step 3 payout validation requires explicit method, account details, and bank name for bank", () => {
  assert.equal(resolveApplyFormSubmit(1).allowSubmit, false);
  assert.equal(resolveApplyFormSubmit(2).allowSubmit, false);
  assert.equal(resolveApplyFormSubmit(3).allowSubmit, true);

  // Missing payout method
  assert.ok(
    validateDropshipperPayoutStep({
      payoutMethod: "",
      payoutAccountNumber: "01712345678",
      payoutAccountName: "Test Partner",
      locale: "en",
    })?.includes("payout method"),
  );
  assert.ok(
    validateDropshipperPayoutStep({
      payoutMethod: "",
      payoutAccountNumber: "01712345678",
      payoutAccountName: "Test Partner",
      locale: "bn",
    })?.includes("পেআউট পদ্ধতি"),
  );

  // Invalid bKash number
  assert.ok(
    validateDropshipperPayoutStep({
      payoutMethod: "bkash",
      payoutAccountNumber: "12345",
      payoutAccountName: "Test Partner",
      locale: "en",
    }),
  );

  // Bank requires bank name
  assert.ok(
    validateDropshipperPayoutStep({
      payoutMethod: "bank",
      payoutAccountNumber: "1234567890",
      payoutAccountName: "Test Partner",
      bankName: "",
      locale: "en",
    })?.includes("bank name"),
  );

  // Valid bKash & Bank pass
  assert.equal(
    validateDropshipperPayoutStep({
      payoutMethod: "bkash",
      payoutAccountNumber: "01712345678",
      payoutAccountName: "Test Partner",
    }),
    null,
  );
  assert.equal(
    validateDropshipperPayoutStep({
      payoutMethod: "bank",
      payoutAccountNumber: "1234567890",
      payoutAccountName: "Test Partner",
      bankName: "Dutch-Bangla Bank",
    }),
    null,
  );
});

test("Item 3: isDropshipperStatusRealtimeEvent matches dropshipper.status_changed and partner notifications", () => {
  assert.equal(
    isDropshipperStatusRealtimeEvent({
      type: "dropshipper.status_changed",
      data: { status: "approved" },
    }),
    true,
  );
  assert.equal(
    isDropshipperStatusRealtimeEvent({
      type: "notification.created",
      data: { type: "dropshipper_status", title: "Dropshipper Application Approved" },
    }),
    true,
  );
  assert.equal(
    isDropshipperStatusRealtimeEvent({
      type: "notification.created",
      data: { type: "order_status", title: "Order Confirmed" },
    }),
    false,
  );
});

test("Item 4: primaryParticipant classifies dropshipper-role users as Dropshipper even on customer_support threads", () => {
  const base: ConversationItem = {
    id: "conv-1",
    type: "customer_support",
    status: "open",
    subject: "Wholesale query",
    customerId: "u-1",
    sellerId: null,
    dropshipperId: null,
    orderId: null,
    productId: null,
    assignedStaffId: null,
    customer: {
      id: "u-1",
      fullName: "Partner Shop",
      email: "partner@example.com",
      phone: "01711111111",
      role: "dropshipper",
      avatarUrl: null,
    },
    seller: null,
    dropshipper: null,
    assignedStaff: null,
    isOnline: false,
    lastSeenAt: null,
    lastMessageAt: null,
    lastMessagePreview: "",
    unreadCount: 1,
    createdAt: "2026-12-14T00:00:00Z",
    updatedAt: "2026-12-14T00:00:00Z",
  };

  assert.equal(primaryParticipant(base).roleLabel, "Dropshipper");
  assert.equal(
    primaryParticipant({
      ...base,
      customer: { ...base.customer!, role: "customer" },
    }).roleLabel,
    "Customer",
  );
});

test("Item 6: /dropshipper sidebar ONLINE STORE, onboarding checklist, and trust tier text translate cleanly to Bangla", () => {
  const bnNav = bn.nav as Record<string, string>;
  for (const key of ["Templates", "Customize", "Pages", "Navigation", "Domain", "Warranty Claims"]) {
    assert.ok(bnNav[key] && bnNav[key] !== key, `Expected Bangla nav translation for ${key}`);
  }

  const expectedBnPhrases = [
    "Online Store",
    "Add your email address",
    "Set up your payout account",
    "Add your first product from catalog",
    "Set selling prices",
    "Publish your storefront (Go Live)",
    "Share your store link",
    "Receive your first order",
    "New Seller is a fulfillment trust tier (active Implesia-fulfilled orders), separate from your subscription plan. Complete delivered orders to unlock Trusted Partner.",
    "Limit:",
    "active (New Seller trust tier)",
    "Separate from your plan ·",
    "deliveries to Trusted Partner",
  ];
  for (const key of expectedBnPhrases) {
    const bn = phrase("bn", key);
    assert.ok(bn && bn !== key, `Expected Bangla phrase translation for "${key}", got "${bn}"`);
    assert.equal(phrase("en", key), key);
  }
});
