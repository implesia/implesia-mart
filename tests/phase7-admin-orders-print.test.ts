import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildAdminPrintHref,
  buildOrdersListFilterHref,
  datePresetRange,
  hasActiveOverviewFilters,
  resolveOrderItemProductHref,
  EMPTY_OVERVIEW_FILTERS,
} from "../lib/admin/order-item-link";
import {
  INVOICE_LAYOUTS,
  LABEL_LAYOUTS,
  isInvoiceLayout,
  isLabelLayout,
  isPrintLayout,
  resolveLabelLayout,
  resolvePrintLayout,
} from "../lib/admin/orders-desk";
import { invoiceQrValue, type PrintOrder } from "../lib/admin/print-sheet";

const ROOT = process.cwd();

function readFile(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function samplePrintOrder(overrides: Partial<PrintOrder> = {}): PrintOrder {
  return {
    id: "ord-1",
    invoiceId: "INV-2026-0042",
    number: "IMP-2026-0042",
    orderNumber: "IMP-2026-0042",
    status: "confirmed",
    origin: "online",
    orderedAt: "2026-12-19T06:00:00Z",
    createdAt: "2026-12-19T06:00:00Z",
    estimatedDeliveryDate: "2026-12-21",
    customerName: "Rahim Uddin",
    phone: "01711000000",
    email: "",
    district: "Dhaka",
    area: "Mirpur",
    address: "House 12, Road 4, Mirpur 10",
    fullAddress: "House 12, Road 4, Mirpur 10, Mirpur, Dhaka",
    notes: "",
    courierName: "Steadfast",
    trackingNumber: "SF-998877",
    paymentMethod: "cod",
    paymentStatus: "unpaid",
    subtotal: 1200,
    manualDiscount: 0,
    couponDiscount: null,
    shipping: 70,
    total: 1270,
    paidAmount: 0,
    dueAmount: 1270,
    items: [],
    ...overrides,
  };
}

test("Phase 7 AC-3/AC-4: print layout validators and legacy fallback", () => {
  assert.deepEqual([...INVOICE_LAYOUTS], ["a4", "a5", "thermal80"]);
  assert.deepEqual([...LABEL_LAYOUTS], ["label2x3", "label3x3"]);

  assert.equal(isPrintLayout("a4"), true);
  assert.equal(isPrintLayout("a5"), true);
  assert.equal(isPrintLayout("thermal80"), true);
  assert.equal(isPrintLayout("label2x3"), true);
  assert.equal(isPrintLayout("label3x3"), true);
  assert.equal(isPrintLayout("letter"), false);

  assert.equal(isInvoiceLayout("a4"), true);
  assert.equal(isInvoiceLayout("a5"), true);
  assert.equal(isInvoiceLayout("label2x3"), false);

  assert.equal(isLabelLayout("label2x3"), true);
  assert.equal(isLabelLayout("label3x3"), true);
  assert.equal(isLabelLayout("a4"), false);

  // Legacy label thermal80 gracefully falls back to label2x3
  assert.equal(resolvePrintLayout("label", "thermal80"), "label2x3");
  assert.equal(resolvePrintLayout("label", null), "label2x3");
  assert.equal(resolvePrintLayout("label", "label3x3"), "label3x3");

  // Invoice defaults to a4 and preserves a5/thermal80
  assert.equal(resolvePrintLayout("invoice", null), "a4");
  assert.equal(resolvePrintLayout("invoice", "a5"), "a5");
  assert.equal(resolvePrintLayout("invoice", "thermal80"), "thermal80");
  assert.equal(resolvePrintLayout("both", "a5"), "a5");

  assert.equal(resolveLabelLayout("label3x3"), "label3x3");
  assert.equal(resolveLabelLayout("thermal80"), "label2x3");
  assert.equal(resolveLabelLayout(null), "label2x3");
});

test("Phase 7 AC-3/AC-4: invoice & label QR encodes Invoice ID / Order Number (not shop URL)", () => {
  const withInvoiceId = samplePrintOrder({
    invoiceId: "INV-2026-0042",
    number: "IMP-2026-0042",
  });
  assert.equal(invoiceQrValue(withInvoiceId), "INV-2026-0042");
  assert.ok(!invoiceQrValue(withInvoiceId).startsWith("http"));

  const withoutInvoiceId = samplePrintOrder({
    invoiceId: "   ",
    number: "IMP-2026-0099",
    orderNumber: "IMP-2026-0099",
  });
  assert.equal(invoiceQrValue(withoutInvoiceId), "IMP-2026-0099");
});

test("Phase 7 AC-2/AC-5: product link resolver prefers slug, falls back to productId, safe null when deleted", () => {
  assert.equal(
    resolveOrderItemProductHref({ slug: "wireless-earbuds", productId: "prod-1" }),
    "/products/wireless-earbuds",
  );
  assert.equal(
    resolveOrderItemProductHref({ slug: "", productId: "prod-1" }),
    "/admin/products/prod-1",
  );
  assert.equal(resolveOrderItemProductHref({ slug: null, productId: null }), null);
  assert.equal(resolveOrderItemProductHref({ slug: "  ", productId: " " }), null);
});

test("Phase 7 AC-1: overview filter helpers build drill-down URL and Dhaka date presets", () => {
  assert.equal(hasActiveOverviewFilters(EMPTY_OVERVIEW_FILTERS), false);
  assert.equal(buildOrdersListFilterHref(EMPTY_OVERVIEW_FILTERS), "/admin/orders/list");

  const href = buildOrdersListFilterHref({
    q: "01711",
    status: "confirmed",
    paymentStatus: "unpaid",
    origin: "online",
    channel: "dropship",
    dateFrom: "2026-12-01",
    dateTo: "2026-12-19",
  });
  assert.equal(
    href,
    "/admin/orders/list?q=01711&status=confirmed&payment_status=unpaid&origin=online&channel=dropship&date_from=2026-12-01&date_to=2026-12-19",
  );

  // 2026-12-19T12:00:00Z is 2026-12-19 18:00 Asia/Dhaka
  const fixedNow = new Date("2026-12-19T12:00:00Z");
  assert.deepEqual(datePresetRange("today", fixedNow), {
    dateFrom: "2026-12-19",
    dateTo: "2026-12-19",
  });
  assert.deepEqual(datePresetRange("7d", fixedNow), {
    dateFrom: "2026-12-13",
    dateTo: "2026-12-19",
  });
});

test("Phase 7 AC-5: Ready-to-Pack print URL builder carries selected invoice & label sizes", () => {
  assert.equal(
    buildAdminPrintHref({
      ids: ["o1", "o2"],
      kind: "both",
      invoiceLayout: "a5",
      labelLayout: "label3x3",
    }),
    "/admin/orders/print?ids=o1%2Co2&kind=both&layout=a5&labelLayout=label3x3",
  );
  assert.equal(
    buildAdminPrintHref({
      ids: ["o1"],
      kind: "label",
      invoiceLayout: "a4",
      labelLayout: "label2x3",
    }),
    "/admin/orders/print?ids=o1&kind=label&layout=label2x3&labelLayout=label2x3",
  );
  assert.equal(
    buildAdminPrintHref({
      ids: ["o1"],
      kind: "invoice",
      invoiceLayout: "a4",
      labelLayout: "label3x3",
    }),
    "/admin/orders/print?ids=o1&kind=invoice&layout=a4",
  );
  assert.equal(
    buildAdminPrintHref({
      ids: [],
      kind: "both",
      invoiceLayout: "a4",
      labelLayout: "label2x3",
    }),
    "/admin/orders/ready-to-pack",
  );
});

test("Phase 7 source checks: horizontal A4/A5 CSS, 2x3/3x3 labels, QR=invoiceId, thumbnails & size selectors", () => {
  const docs = readFile("app/admin/orders/_components/print-documents.tsx");
  assert.ok(docs.includes("A4 landscape"), "A4 landscape @page rule required");
  assert.ok(docs.includes("A5 landscape"), "A5 landscape @page rule required");
  assert.ok(docs.includes("2in 3in"), "2x3 inch label @page rule required");
  assert.ok(docs.includes("3in 3in"), "3x3 inch label @page rule required");
  assert.ok(docs.includes("invoiceQrValue(order)"), "Invoice & Label QR must encode invoice ID");
  assert.ok(docs.includes("thermal80"), "Dropshipper thermal80 invoice must remain supported");

  const desk = readFile("app/admin/orders/_components/print-desk.tsx");
  assert.ok(desk.includes("A4 Horizontal"));
  assert.ok(desk.includes("A5 Horizontal"));
  assert.ok(desk.includes("Label 2×3 in"));
  assert.ok(desk.includes("Label 3×3 in"));

  const overview = readFile("app/admin/orders/_components/orders-overview.tsx");
  assert.ok(overview.includes("buildOrdersListFilterHref"));
  assert.ok(overview.includes("Last 7 Days"));
  assert.ok(overview.includes("Last 30 Days"));

  const list = readFile("app/admin/orders/_components/orders-list.tsx");
  assert.ok(list.includes("OrderItemThumbnail"));
  assert.ok(list.includes("OrderItemTitleLink"));
  assert.ok(list.includes("OrderMobileCard"));

  const rtp = readFile("app/admin/orders/_components/ready-to-pack.tsx");
  assert.ok(rtp.includes("A4 Horizontal"));
  assert.ok(rtp.includes("A5 Horizontal"));
  assert.ok(rtp.includes("Label 2×3 in"));
  assert.ok(rtp.includes("Label 3×3 in"));
  assert.ok(rtp.includes("OrderItemThumbnail"));
  assert.ok(rtp.includes("OrderItemTitleLink"));
});
