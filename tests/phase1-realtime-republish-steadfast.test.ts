import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseRealtimeDropshipAlertPayload } from "@/lib/admin/order-alerts";
import { sanitizePartnerPlanDescription } from "@/lib/dropshipper/plan-labels";
import { shouldFetchSteadfastTracking } from "@/lib/mart-api/steadfast";
import { isIncomingSupportSenderRole } from "@/lib/realtime/chat-sound";

describe("Phase 1 — Admin realtime alerts, billing copy, and console noise guards", () => {
  it("parses dropshipping.alert WebSocket payload for admin notification bell", () => {
    const parsed = parseRealtimeDropshipAlertPayload({
      event_type: "application_submitted",
      title: "New dropshipper application: Dhaka Gadget Hub",
      body: "Dhaka Gadget Hub (01711000000) submitted a partner application.",
      url: "/admin/dropshipping/partners/123",
      entity_id: "123",
      created_at: "2026-12-17T08:00:00Z",
    });

    assert.ok(parsed);
    assert.equal(parsed.id, "ds:application_submitted:123");
    assert.equal(parsed.eventType, "application_submitted");
    assert.equal(parsed.title, "New dropshipper application: Dhaka Gadget Hub");
    assert.equal(parsed.url, "/admin/dropshipping/partners/123");
    assert.equal(parseRealtimeDropshipAlertPayload({}), null);
    assert.equal(parseRealtimeDropshipAlertPayload(null), null);
  });

  it("treats dropshipper, customer, and seller as incoming support sender roles", () => {
    assert.equal(isIncomingSupportSenderRole("dropshipper"), true);
    assert.equal(isIncomingSupportSenderRole("customer"), true);
    assert.equal(isIncomingSupportSenderRole("seller"), true);
    assert.equal(isIncomingSupportSenderRole("superadmin"), false);
    assert.equal(isIncomingSupportSenderRole("editor"), false);
    assert.equal(isIncomingSupportSenderRole("viewer"), false);
    assert.equal(isIncomingSupportSenderRole(""), false);
    assert.equal(isIncomingSupportSenderRole(null), false);
  });

  it("strips disallowed Own Courier API copy from partner-facing plan descriptions in EN and BN", () => {
    const legacyBusiness = {
      slug: "business",
      description:
        "Unlimited external products, custom domain, own courier API & full white-label.",
      description_bn:
        "আনলিমিটেড এক্সটার্নাল প্রোডাক্ট, কাস্টম ডোমেইন, নিজস্ব কুরিয়ার API ও সম্পূর্ণ হোয়াইট-লেবেল।",
    };

    const en = sanitizePartnerPlanDescription(legacyBusiness, "en");
    const bn = sanitizePartnerPlanDescription(legacyBusiness, "bn");

    assert.equal(en.toLowerCase().includes("own courier api"), false);
    assert.equal(bn.toLowerCase().includes("নিজস্ব কুরিয়ার api"), false);
    assert.ok(en.includes("shop name & logo"));
    assert.ok(bn.includes("শপের নাম ও লোগো"));

    const starter = {
      slug: "starter",
      description: "Free starter plan for new dropshippers.",
      description_bn: "নতুন ড্রপশিপারদের জন্য ফ্রি স্টার্টার প্ল্যান।",
    };
    assert.equal(sanitizePartnerPlanDescription(starter, "en"), starter.description);
    assert.equal(sanitizePartnerPlanDescription(starter, "bn"), starter.description_bn);
  });

  it("skips Steadfast tracking fetch for unbooked orders and allows booked Steadfast orders", () => {
    assert.equal(shouldFetchSteadfastTracking({ courierName: "", trackingNumber: "" }), false);
    assert.equal(shouldFetchSteadfastTracking({ courierName: "Pathao", trackingNumber: "P123" }), false);
    assert.equal(shouldFetchSteadfastTracking({ courierName: "Steadfast", trackingNumber: "" }), true);
    assert.equal(shouldFetchSteadfastTracking({ courierName: "steadfast", trackingNumber: "SF-99" }), true);
    assert.equal(shouldFetchSteadfastTracking({ courierName: "", trackingNumber: "SF-99" }), true);
  });
});
