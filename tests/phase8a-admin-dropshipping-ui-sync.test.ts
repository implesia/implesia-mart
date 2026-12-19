import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  ADMIN_NAV,
  isAdminBranchActive,
  isAdminNavActive,
  type AdminNavItem,
} from "../app/admin/_config/nav";
import {
  EMPTY_DROPSHIPPING_OVERVIEW_FILTERS,
  applyOverviewDatePreset,
  buildDropshipOrdersDrilldownUrl,
  buildPartnersUrl,
  buildPlansUrl,
  buildSubscriptionsUrl,
  hasActiveDropshippingOverviewFilters,
  parsePartnerStatusParam,
  parsePlansTabParam,
  parseSubscriptionExpiringParam,
  parseSubscriptionStatusParam,
  partnersHeadingForStatus,
  plansHeadingForTab,
  subscriptionsHeadingForParams,
} from "../lib/admin/dropshipping-query";

const ROOT = process.cwd();

function readFile(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function findDropshipperGroupItems(): AdminNavItem[] {
  const group = ADMIN_NAV.find((g) => g.title === "Dropshipper");
  assert.ok(group, "Dropshipper nav group must exist");
  return group.items;
}

test("Phase 8A AC-5: sidebar active-link highlights exact query-param child without double-highlighting base sibling", () => {
  const items = findDropshipperGroupItems();
  const partnersParent = items.find((i) => i.id === "dropshipper-partners");
  const subsParent = items.find((i) => i.id === "dropshipper-subscriptions");
  assert.ok(partnersParent?.children?.length, "Partners children must exist");
  assert.ok(subsParent?.children?.length, "Subscriptions children must exist");

  const partnerChildren = partnersParent.children;
  const allPartners = partnerChildren.find((c) => c.href === "/admin/dropshipping/partners")!;
  const pendingPartners = partnerChildren.find(
    (c) => c.href === "/admin/dropshipping/partners?status=pending",
  )!;
  const suspendedPartners = partnerChildren.find(
    (c) => c.href === "/admin/dropshipping/partners?status=suspended",
  )!;

  // On /admin/dropshipping/partners?status=pending → ONLY Applications & KYC is active
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", pendingPartners, "status=pending", partnerChildren),
    true,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", allPartners, "status=pending", partnerChildren),
    false,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", suspendedPartners, "status=pending", partnerChildren),
    false,
  );
  assert.equal(isAdminBranchActive("/admin/dropshipping/partners", partnersParent, "status=pending"), true);

  // On /admin/dropshipping/partners?status=suspended → ONLY Suspended / On Hold is active
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", suspendedPartners, "status=suspended", partnerChildren),
    true,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", allPartners, "status=suspended", partnerChildren),
    false,
  );

  // On /admin/dropshipping/partners (no query) → ONLY All Partners is active
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", allPartners, "", partnerChildren),
    true,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/partners", pendingPartners, "", partnerChildren),
    false,
  );

  // Subscriptions & Plans children
  const subChildren = subsParent.children;
  const subOverview = subChildren.find((c) => c.href === "/admin/dropshipping/subscriptions")!;
  const subExpiring = subChildren.find(
    (c) => c.href === "/admin/dropshipping/subscriptions?expiring=7",
  )!;
  const planPayments = subChildren.find(
    (c) => c.href === "/admin/dropshipping/plans?tab=payments",
  )!;
  const plansPricing = subChildren.find((c) => c.href === "/admin/dropshipping/plans")!;

  assert.equal(
    isAdminNavActive("/admin/dropshipping/subscriptions", subExpiring, "expiring=7", subChildren),
    true,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/subscriptions", subOverview, "expiring=7", subChildren),
    false,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/subscriptions", subOverview, "", subChildren),
    true,
  );

  assert.equal(
    isAdminNavActive("/admin/dropshipping/plans", planPayments, "tab=payments", subChildren),
    true,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/plans", plansPricing, "tab=payments", subChildren),
    false,
  );
  assert.equal(
    isAdminNavActive("/admin/dropshipping/plans", plansPricing, "", subChildren),
    true,
  );
});

test("Phase 8A AC-2/AC-3/AC-4: URL query-param parsers, builders, and dynamic headings", () => {
  // Partners
  assert.equal(parsePartnerStatusParam("pending"), "pending");
  assert.equal(parsePartnerStatusParam("suspended"), "suspended");
  assert.equal(parsePartnerStatusParam("invalid"), "all");
  assert.equal(parsePartnerStatusParam(null), "all");
  assert.equal(buildPartnersUrl({ status: "pending" }), "/admin/dropshipping/partners?status=pending");
  assert.equal(buildPartnersUrl({ status: "all" }), "/admin/dropshipping/partners");
  assert.match(partnersHeadingForStatus("pending").title, /KYC/i);
  assert.match(partnersHeadingForStatus("suspended").title, /Suspended/i);

  // Subscriptions
  assert.equal(parseSubscriptionExpiringParam("7"), "7");
  assert.equal(parseSubscriptionExpiringParam("99"), "");
  assert.equal(parseSubscriptionStatusParam("hold"), "hold");
  assert.equal(parseSubscriptionStatusParam("bad"), "all");
  assert.equal(
    buildSubscriptionsUrl({ expiring: "7", status: "all" }),
    "/admin/dropshipping/subscriptions?expiring=7",
  );
  assert.equal(
    buildSubscriptionsUrl({ expiring: "", status: "all" }),
    "/admin/dropshipping/subscriptions",
  );
  assert.match(subscriptionsHeadingForParams("7", "all").title, /7d/);

  // Plans
  assert.equal(parsePlansTabParam("payments"), "payments");
  assert.equal(parsePlansTabParam("plans"), "plans");
  assert.equal(parsePlansTabParam(null), "plans");
  assert.equal(buildPlansUrl("payments"), "/admin/dropshipping/plans?tab=payments");
  assert.equal(buildPlansUrl("plans"), "/admin/dropshipping/plans");
  assert.match(plansHeadingForTab("payments").title, /Payments Queue/i);
  assert.match(plansHeadingForTab("plans").title, /Plans & Pricing/i);
});

test("Phase 8A AC-1: Overview filter helpers build Dhaka presets and drill-down URLs", () => {
  assert.equal(hasActiveDropshippingOverviewFilters(EMPTY_DROPSHIPPING_OVERVIEW_FILTERS), false);
  const fixedNow = new Date("2026-12-19T12:00:00Z");
  const today = applyOverviewDatePreset(EMPTY_DROPSHIPPING_OVERVIEW_FILTERS, "today", fixedNow);
  assert.equal(today.dateFrom, "2026-12-19");
  assert.equal(today.dateTo, "2026-12-19");
  assert.equal(hasActiveDropshippingOverviewFilters(today), true);

  assert.equal(
    buildDropshipOrdersDrilldownUrl({
      dateFrom: "2026-12-01",
      dateTo: "2026-12-19",
      q: "017",
    }),
    "/admin/orders/list?channel=dropship&date_from=2026-12-01&date_to=2026-12-19&q=017",
  );
});

test("Phase 8A source guards: useSearchParams URL sync, prefetch={false}, NID badge, and responsive cards", () => {
  const partners = readFile("app/admin/dropshipping/partners/page.tsx");
  assert.ok(partners.includes("useSearchParams()"), "Partners page must read useSearchParams()");
  assert.ok(partners.includes("prefetch={false}"), "Partners page must keep prefetch={false} on /s/<slug>");
  assert.ok(partners.includes("NidOcrBadge"), "Partners page must render NID OCR badge");
  assert.ok(partners.includes("md:hidden"), "Partners page must render responsive mobile cards");

  const subs = readFile("app/admin/dropshipping/subscriptions/page.tsx");
  assert.ok(subs.includes("parseSubscriptionExpiringParam"), "Subscriptions must derive expiring from URL");
  assert.ok(subs.includes("md:hidden"), "Subscriptions must render responsive mobile cards");

  const plans = readFile("app/admin/dropshipping/plans/page.tsx");
  assert.ok(plans.includes("useSearchParams()"), "Plans page must read useSearchParams()");
  assert.ok(plans.includes("parsePlansTabParam"), "Plans page must derive tab from URL");
  assert.ok(plans.includes("md:hidden"), "Plans page must render responsive mobile cards for Payments Queue");

  const shell = readFile("app/admin/_components/admin-shell.tsx");
  assert.ok(shell.includes("useSearchParams()"), "AdminShell SidebarNav must read useSearchParams()");
});
