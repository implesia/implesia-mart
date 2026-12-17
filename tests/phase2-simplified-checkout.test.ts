import assert from "node:assert/strict";
import test from "node:test";

import { validateShipping } from "../app/(client)/checkout/_lib/validate-shipping";
import {
  CHECKOUT_DELIVERY_ZONES,
  SUBURBAN_AREAS_BN,
  SUBURBAN_AREAS_EN,
  defaultDistrictForZone,
  deliveryZoneHint,
  deliveryZoneLabel,
} from "../lib/checkout-zones";
import {
  buildFunnelOrderPayload,
  buildFunnelQuotePayload,
} from "../lib/dropshipper-storefront/funnel";

test("Phase 2 delivery zones expose exactly 3 options with the 5 suburban areas in EN and BN", () => {
  assert.deepEqual(
    CHECKOUT_DELIVERY_ZONES.map((z) => z.id),
    ["inside", "suburban", "outside"],
  );
  assert.equal(deliveryZoneLabel("inside", "en"), "Inside Dhaka");
  assert.equal(deliveryZoneLabel("inside", "bn"), "ঢাকার ভেতরে");
  assert.equal(deliveryZoneLabel("suburban", "en"), "Dhaka Suburban");
  assert.equal(deliveryZoneLabel("suburban", "bn"), "ঢাকার শহরতলি");
  assert.equal(deliveryZoneLabel("outside", "en"), "Outside Dhaka");
  assert.equal(deliveryZoneLabel("outside", "bn"), "ঢাকার বাইরে");

  assert.equal(
    deliveryZoneHint("suburban", "en"),
    "Savar, Ashulia, Gazipur, Keraniganj, Narayanganj",
  );
  assert.equal(
    deliveryZoneHint("suburban", "bn"),
    "সাভার, আশুলিয়া, গাজীপুর, কেরানীগঞ্জ, নারায়ণগঞ্জ",
  );
  assert.equal(SUBURBAN_AREAS_EN.length, 5);
  assert.equal(SUBURBAN_AREAS_BN.length, 5);
  assert.equal(defaultDistrictForZone("inside"), "Inside Dhaka");
  assert.equal(defaultDistrictForZone("suburban"), "Dhaka Suburban");
  assert.equal(defaultDistrictForZone("outside"), "Outside Dhaka");
});

test("Phase 2 validateShipping accepts 4-field form without email, district, or area", () => {
  const errors = validateShipping({
    name: "Tushar Hossen",
    phone: "01712345678",
    address: "House 12, Road 4, Mirpur 10",
    notes: "Call before delivery",
  });
  assert.deepEqual(errors, {});

  const missing = validateShipping({
    name: "",
    phone: "012",
    address: "Ab",
    notes: "",
  });
  assert.ok(missing.name);
  assert.ok(missing.phone);
  assert.ok(missing.address);
  assert.equal(missing.email, undefined);
  assert.equal(missing.district, undefined);
  assert.equal(missing.area, undefined);
});

test("Phase 2 funnel payload builders send delivery_zone without requiring district/area", () => {
  const quote = buildFunnelQuotePayload({
    productId: "prod-1",
    quantity: 2,
    deliveryZone: "suburban",
  });
  assert.equal(quote.delivery_zone, "suburban");
  assert.equal(quote.district, "");
  assert.equal(quote.area, "");

  const order = buildFunnelOrderPayload({
    productId: "prod-1",
    quantity: 2,
    deliveryZone: "outside",
    customerName: "Arif Rahman",
    phone: "01812345678",
    address: "Station Road, Bogura",
    note: "Leave at gate",
  });
  assert.equal(order.delivery_zone, "outside");
  assert.equal(order.district, "");
  assert.equal(order.area, "");
  assert.equal(order.customer_name, "Arif Rahman");
  assert.equal(order.note, "Leave at gate");
});
