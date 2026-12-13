import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getCatalogDisplayPricing,
  getDomainStatusPresentation,
  getIncompleteSidebarBadge,
  mapIncompleteOrderToNewOrderPrefill,
  resolveApplyFormSubmit,
  resolveHeaderDropshipperLink,
  resolveStartFreeHref,
  validateExternalProductForm,
  validateProductImageFile,
} from "@/lib/dropshipper/ux-helpers";
import { resolveSignupDestination } from "@/lib/dropshipper-storefront/nav-injection";
import { copyrightLine } from "@/lib/footer-view";

describe("QA Phase 6 — Dropshipper UX & Onboarding", () => {
  it("UX-01: computes positive default selling price & margin when suggested retail <= wholesale", () => {
    const fromBackend = getCatalogDisplayPricing({
      dropshipPrice: 1000,
      suggestedRetailPrice: 1000,
      defaultSellingPrice: 1270,
      estimatedProfit: 200,
      estimatedFees: 70,
      suggestedRetailBelowWholesale: false,
    });
    assert.equal(fromBackend.sellingPrice, 1270);
    assert.equal(fromBackend.estimatedProfit, 200);
    assert.equal(fromBackend.belowWholesale, false);

    const anomalyFallback = getCatalogDisplayPricing({
      dropshipPrice: 1000,
      suggestedRetailPrice: 800,
    });
    assert.equal(anomalyFallback.sellingPrice, 1200);
    assert.equal(anomalyFallback.estimatedProfit, 200);
    assert.equal(anomalyFallback.belowWholesale, true);
  });

  it("UX-03: apply step machine never allows submit before step 3", () => {
    assert.deepEqual(resolveApplyFormSubmit(1), { allowSubmit: false, nextStep: 2 });
    assert.deepEqual(resolveApplyFormSubmit(2), { allowSubmit: false, nextStep: 3 });
    assert.deepEqual(resolveApplyFormSubmit(3), { allowSubmit: true, nextStep: 3 });
  });

  it("UX-04: Start Free routes logged-out to Register, logged-in to Apply, approved to Dashboard", () => {
    assert.equal(
      resolveStartFreeHref({ isAuthenticated: false, dropshipperStatus: null }),
      "/register?intent=dropshipper&next=%2Fdropshipper%2Fapply",
    );
    assert.equal(
      resolveStartFreeHref({ isAuthenticated: false, dropshipperStatus: null }, "growth"),
      "/register?intent=dropshipper&next=%2Fdropshipper%2Fapply%3Fplan%3Dgrowth",
    );
    assert.equal(
      resolveStartFreeHref({ isAuthenticated: true, dropshipperStatus: null }),
      "/dropshipper/apply",
    );
    assert.equal(
      resolveStartFreeHref({ isAuthenticated: true, dropshipperStatus: "approved" }),
      "/dropshipper",
    );
    assert.equal(
      resolveSignupDestination("dropshipper", "/dropshipper/apply?plan=growth"),
      "/dropshipper/apply?plan=growth",
    );
  });

  it("UX-05: Header dropshipper link reflects approved, pending, and none", () => {
    assert.deepEqual(resolveHeaderDropshipperLink("approved"), {
      href: "/dropshipper",
      label: "Dropshipper Dashboard",
      kind: "dashboard",
    });
    assert.deepEqual(resolveHeaderDropshipperLink("pending"), {
      href: "/dropshipper/apply",
      label: "Application pending",
      kind: "pending",
    });
    assert.deepEqual(resolveHeaderDropshipperLink(null), {
      href: "/dropshipper/apply",
      label: "Become a Dropshipper",
      kind: "apply",
    });
  });

  it("UX-06: Convert-to-Order prefill preserves cart items, quantities, and unit prices", () => {
    const prefill = mapIncompleteOrderToNewOrderPrefill({
      id: "inc-123",
      customer_name: "Karim",
      phone: "01700000000",
      district: "Dhaka",
      area: "Uttara",
      address: "Sector 7",
      items_json: [
        {
          source_type: "implesia",
          product_id: "prod-570",
          variant_id: null,
          title: "Electric Kettle",
          quantity: 1,
          unit_price: 570,
        },
      ],
    });
    assert.equal(prefill.incompleteOrderId, "inc-123");
    assert.equal(prefill.customerName, "Karim");
    assert.equal(prefill.items.length, 1);
    assert.equal(prefill.items[0].productId, "prod-570");
    assert.equal(prefill.items[0].unitPrice, 570);
    assert.equal(prefill.items[0].quantity, 1);
  });

  it("UX-07: Incomplete sidebar badge shows lock + Growth on locked plans and count when unlocked", () => {
    assert.deepEqual(getIncompleteSidebarBadge(false, 5), {
      locked: true,
      label: "Growth",
      count: 0,
    });
    assert.deepEqual(getIncompleteSidebarBadge(true, 4), {
      locked: false,
      label: "4",
      count: 4,
    });
    assert.deepEqual(getIncompleteSidebarBadge(true, 0), {
      locked: false,
      label: null,
      count: 0,
    });
  });

  it("UX-10: Domain status shows DNS not found before Securing (SSL)", () => {
    const missingDns = getDomainStatusPresentation({
      status: "pending_dns",
      ssl_status: "pending_validation",
    });
    assert.equal(missingDns.kind, "pending_dns");
    assert.match(missingDns.labelEn, /DNS not found/i);
    assert.equal(missingDns.dnsVerified, false);

    const verifying = getDomainStatusPresentation({
      status: "verifying",
      ssl_status: "initializing",
    });
    assert.equal(verifying.kind, "verifying");
    assert.equal(verifying.dnsVerified, false);

    const securingSsl = getDomainStatusPresentation({
      status: "active",
      ssl_status: "pending_validation",
    });
    assert.equal(securingSsl.kind, "securing_ssl");
    assert.equal(securingSsl.labelEn, "Securing (SSL)");
    assert.equal(securingSsl.dnsVerified, true);

    const live = getDomainStatusPresentation({
      status: "active",
      ssl_status: "active",
    });
    assert.equal(live.kind, "active");
    assert.equal(live.dnsVerified, true);
  });

  it("UX-14: External product client validation mirrors server rules", () => {
    const invalid = validateExternalProductForm({
      title: "A",
      price: "0",
      stock: "-1",
      sku: "x".repeat(65),
    });
    assert.ok(invalid.title);
    assert.ok(invalid.price);
    assert.ok(invalid.stock);
    assert.ok(invalid.sku);

    const valid = validateExternalProductForm({
      title: "Leather Wallet",
      price: "990",
      stock: "10",
      weightGrams: "300",
    });
    assert.deepEqual(valid, {});

    assert.ok(validateProductImageFile({ type: "text/plain", size: 100 }));
    assert.ok(validateProductImageFile({ type: "image/jpeg", size: 6 * 1024 * 1024 }));
    assert.equal(validateProductImageFile({ type: "image/webp", size: 500_000 }), null);
  });

  it("UX-16: copyrightLine replaces {year} and case/whitespace variants", () => {
    assert.equal(copyrightLine("© {year} My Shop", 2026), "© 2026 My Shop");
    assert.equal(copyrightLine("© {YEAR} My Shop", 2026), "© 2026 My Shop");
    assert.equal(copyrightLine("© { year } My Shop", 2026), "© 2026 My Shop");
  });
});
