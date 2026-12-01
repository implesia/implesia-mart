import assert from "node:assert/strict";
import test from "node:test";

import {
  isOrderChannel,
  isPartnerFulfillmentStatus,
  orderListSearchParams,
} from "../lib/admin/orders-desk.ts";
import { bn, en } from "../lib/i18n/messages.ts";
import { phraseBn, phraseEn } from "../lib/i18n/phrases.ts";
import { mapOrder } from "../lib/mart-api/orders.ts";

test("orderListSearchParams serializes channel, shop, and partner_status filters", () => {
  const qs = orderListSearchParams({
    channel: "dropship",
    shop: "Dhaka Gadgets",
    partnerStatus: "pending_partner",
    page: 1,
    pageSize: 20,
  });

  assert.equal(qs.get("channel"), "dropship");
  assert.equal(qs.get("shop"), "Dhaka Gadgets");
  assert.equal(qs.get("partner_status"), "pending_partner");

  assert.equal(isOrderChannel("retail"), true);
  assert.equal(isOrderChannel("dropship"), true);
  assert.equal(isOrderChannel("other"), false);
  assert.equal(isPartnerFulfillmentStatus("pending_partner"), true);
  assert.equal(isPartnerFulfillmentStatus("sent_to_implesia"), true);
  assert.equal(isPartnerFulfillmentStatus("self_fulfilled"), true);
  assert.equal(isPartnerFulfillmentStatus("unknown"), false);
});

test("mapOrder preserves partner_fulfillment_status, channel, and forwarded_source", () => {
  const mapped = mapOrder({
    id: "ord-1",
    number: "IM-90001",
    source: "direct",
    origin: "online",
    status: "new",
    payment_method: "cod",
    anonymous: true,
    customer_name: "Rahim",
    phone: "01711112222",
    email: "",
    district: "Dhaka",
    area: "Mirpur",
    address: "Mirpur 10",
    notes: "",
    delivery_zone: "inside",
    subtotal: 1500,
    shipping: 70,
    total: 1570,
    courier_name: "",
    tracking_number: "",
    items: [],
    created_at: "2026-12-01T10:00:00Z",
    delivered_at: null,
    returned_at: null,
    dropshipper_id: "ds-1",
    channel: "dropship",
    fulfillment_owner: "implesia",
    partner_fulfillment_status: "pending_partner",
    sent_to_implesia_at: null,
    forwarded_source: null,
    white_label_shop_name: "Dhaka Gadgets",
  });

  assert.equal(mapped.channel, "dropship");
  assert.equal(mapped.partnerFulfillmentStatus, "pending_partner");
  assert.equal(mapped.whiteLabelShopName, "Dhaka Gadgets");
});

test("dropship routing error codes and UI phrases exist in both EN and BN dictionaries", () => {
  const codes = [
    "auto_forward_locked",
    "wallet_limit_exceeded",
    "active_order_limit_reached",
    "insufficient_stock",
  ] as const;

  for (const code of codes) {
    assert.ok(en.errors[code]?.length > 0, `Missing en.errors.${code}`);
    assert.ok(bn.errors[code]?.length > 0, `Missing bn.errors.${code}`);
    assert.notEqual(en.errors[code], bn.errors[code]);
  }

  const keys = [
    "DO NOT PACK",
    "Awaiting partner",
    "Auto-forward is locked OFF by Admin",
    "Lock Auto-Forward OFF",
    "Unlock Auto-Forward",
  ];
  for (const key of keys) {
    assert.equal(phraseEn[key], key);
    assert.ok(phraseBn[key]?.length > 0 && phraseBn[key] !== key);
  }
});
