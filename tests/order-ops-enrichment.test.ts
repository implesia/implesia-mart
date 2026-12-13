import assert from "node:assert/strict";
import test from "node:test";

import { mapOrder } from "@/lib/mart-api/orders";

test("mapOrder maps partner_summary, wallet_settlement, courier_risk_summary, closure_reason, and item weight", () => {
  const mapped = mapOrder({
    id: "8d91c402-4a2b-47e9-8f11-9c2a01b7e410",
    number: "IM-DS89F2A1",
    source: "direct",
    origin: "online",
    status: "returned",
    call_status: "confirmed",
    payment_method: "cod",
    payment_status: "unpaid",
    advance_percent: null,
    advance_amount: 0,
    due_amount: 1650,
    payment_reference: "",
    anonymous: false,
    customer_name: "Tanvir Ahmed",
    phone: "01819442210",
    email: "",
    district: "Dhaka",
    area: "Mirpur 10",
    address: "House 14, Road 6, Mirpur",
    notes: "",
    delivery_zone: "inside",
    subtotal: 1570,
    shipping: 80,
    total: 1650,
    total_weight_grams: 1200,
    courier_name: "Steadfast",
    tracking_number: "SFR261208DS9F2A109",
    items: [
      {
        id: "item-1",
        product_id: "prod-1",
        variant_id: "var-1",
        sku: "IM-VIS-RH-EASY-WHT",
        title: "VISION Room Heater Easy 2000W",
        slug: "vision-room-heater",
        image_src: "/media/products/heater.png",
        unit_price: 1570,
        quantity: 1,
        line_total: 1570,
        unit_weight_grams: 1000,
        selection: [{ name: "Color", label: "White", swatch: "#ffffff" }],
      },
    ],
    created_at: "2026-12-08T10:42:11.000Z",
    delivered_at: null,
    returned_at: "2026-12-08T14:00:00.000Z",
    dropshipper_id: "user-1",
    channel: "dropship",
    partner_summary: {
      profile_id: "prof-1",
      user_id: "user-1",
      partner_name: "Md. Rafiqul Islam",
      shop_name: "Gadget Bangla BD",
      shop_slug: "gadget-bangla",
      partner_phone: "01911223344",
      partner_plan: "Business",
      partner_plan_slug: "business",
      partner_status: "approved",
      kyc_verified: true,
      profile_url: "/admin/dropshipping/partners/prof-1",
    },
    wallet_settlement: {
      status: "clawed_back",
      pricing_review_required: true,
      pricing_review_reason: "Margin below floor",
      ledger_entry_id: "tx-1",
      amount: -130,
      unlock_at: null,
      unlocked_at: null,
      note: "RTO charge deducted",
    },
    courier_risk_summary: {
      risk_level: "medium",
      overall_success_rate: 72.5,
      total_parcels: 20,
      delivered_parcels: 14,
      cancelled_parcels: 6,
      checked_at: "2026-12-08T11:00:00.000Z",
      stale: false,
      providers: [{ name: "Steadfast", total: 12, delivered: 9, cancelled: 3, success_rate: 75 }],
    },
    closure_reason: {
      type: "returned",
      code: "customer_refused",
      label: "Customer refused COD parcel",
      reported_by: "Steadfast Hub",
      reported_at: "2026-12-08T14:00:00.000Z",
    },
  });

  assert.equal(mapped.items[0]?.unitWeightGrams, 1000);
  assert.equal(mapped.partnerSummary?.profileUrl, "/admin/dropshipping/partners/prof-1");
  assert.equal(mapped.partnerSummary?.partnerPlan, "Business");
  assert.equal(mapped.walletSettlement?.status, "clawed_back");
  assert.equal(mapped.walletSettlement?.pricingReviewRequired, true);
  assert.equal(mapped.courierRiskSummary?.overallSuccessRate, 72.5);
  assert.equal(mapped.courierRiskSummary?.providers[0]?.name, "Steadfast");
  assert.equal(mapped.closureReason?.type, "returned");
  assert.equal(mapped.closureReason?.label, "Customer refused COD parcel");
});
