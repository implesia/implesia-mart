import assert from "node:assert/strict";
import test from "node:test";

import { printPdfFilename } from "@/lib/admin/download-print-pdf";
import { isPrintKind, isPrintLayout } from "@/lib/admin/orders-desk";
import { printOrderFromApi } from "@/lib/admin/print-sheet";

test("PrintKind and PrintLayout validators accept packing_slip and thermal80", () => {
  assert.equal(isPrintKind("invoice"), true);
  assert.equal(isPrintKind("packing_slip"), true);
  assert.equal(isPrintKind("label"), true);
  assert.equal(isPrintKind("both"), true);
  assert.equal(isPrintKind("unknown"), false);

  assert.equal(isPrintLayout("a4"), true);
  assert.equal(isPrintLayout("thermal80"), true);
  assert.equal(isPrintLayout("letter"), false);
});

test("printPdfFilename supports packing_slip single and bulk filenames", () => {
  assert.equal(printPdfFilename("packing_slip", ["IM-1234ABCD"]), "IM-1234ABCD-packing_slip.pdf");
  assert.equal(printPdfFilename("packing_slip", ["IM-1", "IM-2"]), "orders-packing_slip.pdf");
});

test("printOrderFromApi maps partner white-label address, hidePoweredBy, and trackingPageUrl", () => {
  const mapped = printOrderFromApi({
    id: "ord-1",
    number: "IM-AABBCCDD",
    status: "confirmed",
    origin: "online",
    created_at: "2026-12-06T06:00:00Z",
    customer_name: "গ্রাহক ১",
    phone: "01712345678",
    district: "Dhaka",
    area: "Mirpur",
    address: "বাসা ১২",
    notes: "",
    courier_name: "Steadfast",
    tracking_number: "SF123",
    payment_method: "cod",
    payment_status: "unpaid",
    subtotal: 1200,
    manual_discount: 0,
    shipping: 70,
    total: 1270,
    paid_amount: 0,
    due_amount: 1270,
    items: [],
    dropshipper_id: "ds-1",
    white_label_shop_name: "Alpha Gadgets",
    white_label_shop_phone: "01755667788",
    white_label_shop_address: "Dhanmondi, Dhaka",
    white_label_store_slug: "alpha-gadgets",
    hide_powered_by: true,
    tracking_page_url: "/s/alpha-gadgets/order-status?number=IM-AABBCCDD",
  });
  assert.equal(mapped.whiteLabelShopName, "Alpha Gadgets");
  assert.equal(mapped.whiteLabelShopAddress, "Dhanmondi, Dhaka");
  assert.equal(mapped.hidePoweredBy, true);
  assert.equal(mapped.trackingPageUrl, "/s/alpha-gadgets/order-status?number=IM-AABBCCDD");
});
