import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  MOBILE_BOTTOM_NAV_SLOTS,
  OPEN_MOBILE_MENU_EVENT,
  isMobileBottomNavSlotActive,
  resolveMobileNavAccountHref,
  shouldShowMobileBottomNav,
} from "../lib/mobile-bottom-nav";

const ROOT = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Phase 6: exactly 5 icon-only bottom nav slots with Menu pinned bottom-right", () => {
  assert.equal(MOBILE_BOTTOM_NAV_SLOTS.length, 5);
  assert.deepEqual(
    MOBILE_BOTTOM_NAV_SLOTS.map((s) => s.id),
    ["home", "products", "cart", "account", "menu"],
  );
  for (const slot of MOBILE_BOTTOM_NAV_SLOTS) {
    assert.ok(slot.icon.length > 0);
    assert.ok(slot.labelEn.length > 0);
    assert.ok(slot.labelBn.length > 0);
  }
});

test("Phase 6: route scoping hides bottom nav on /admin, /dropshipper, /s/*, /preview, /checkout", () => {
  // Shown on main public storefront routes
  assert.equal(shouldShowMobileBottomNav("/"), true);
  assert.equal(shouldShowMobileBottomNav("/products"), true);
  assert.equal(shouldShowMobileBottomNav("/products/smart-kettle"), true);
  assert.equal(shouldShowMobileBottomNav("/dashboard"), true);
  assert.equal(shouldShowMobileBottomNav("/login"), true);
  assert.equal(shouldShowMobileBottomNav("/dropshipping"), true);

  // Hidden on scoped routes
  assert.equal(shouldShowMobileBottomNav("/checkout"), false);
  assert.equal(shouldShowMobileBottomNav("/checkout/success"), false);
  assert.equal(shouldShowMobileBottomNav("/admin"), false);
  assert.equal(shouldShowMobileBottomNav("/admin/orders"), false);
  assert.equal(shouldShowMobileBottomNav("/dropshipper"), false);
  assert.equal(shouldShowMobileBottomNav("/dropshipper/catalog"), false);
  assert.equal(shouldShowMobileBottomNav("/s/demo-shop"), false);
  assert.equal(shouldShowMobileBottomNav("/s/demo-shop/checkout"), false);
  assert.equal(shouldShowMobileBottomNav("/preview/store/demo-shop"), false);
});

test("Phase 6: account slot href and active route helpers", () => {
  assert.equal(resolveMobileNavAccountHref(true), "/dashboard");
  assert.equal(resolveMobileNavAccountHref(false), "/login");

  assert.equal(isMobileBottomNavSlotActive("home", "/"), true);
  assert.equal(isMobileBottomNavSlotActive("home", "/products"), false);
  assert.equal(isMobileBottomNavSlotActive("products", "/products/kettle"), true);
  assert.equal(isMobileBottomNavSlotActive("account", "/dashboard/orders"), true);
  assert.equal(isMobileBottomNavSlotActive("account", "/login"), true);
  assert.equal(isMobileBottomNavSlotActive("menu", "/"), false);
});

test("Phase 6: MobileBottomNav is icon-only, md:hidden, safe-area aware, and triggers right drawer", () => {
  const nav = read("app/(client)/_components/common/mobile-bottom-nav.tsx");
  assert.ok(nav.includes("md:hidden"));
  assert.ok(nav.includes("pb-[env(safe-area-inset-bottom)]"));
  assert.ok(nav.includes("grid-cols-5"));
  assert.ok(nav.includes("OPEN_MOBILE_MENU_EVENT"));
  assert.ok(nav.includes("aria-label="));
  // Ensure no visible text label spans are rendered under icons
  assert.equal(nav.includes("slot.labelEn}"), false);
  assert.equal(nav.includes("slot.labelBn}"), false);

  const header = read("app/(client)/_components/common/header.tsx");
  assert.ok(header.includes("OPEN_MOBILE_MENU_EVENT"));
  assert.ok(header.includes("right-0"));
  assert.ok(header.includes("translate-x-full"));
  assert.ok(header.includes("LanguageSwitch"));

  const frame = read("app/(client)/_components/common/storefront-frame.tsx");
  assert.ok(frame.includes("pb-16 md:pb-0"));
  assert.ok(frame.includes("<MobileBottomNav />"));

  const floating = read("app/(client)/_components/common/floating-actions.tsx");
  assert.ok(floating.includes("bottom-[4.75rem] md:bottom-6"));
  assert.ok(floating.includes("bottom-[9.25rem] md:bottom-[5.75rem]"));

  const buyBar = read("app/(client)/products/_components/product-mobile-buy-bar.tsx");
  assert.ok(buyBar.includes("bottom-14"));
  assert.ok(buyBar.includes("md:bottom-0"));
  assert.equal(OPEN_MOBILE_MENU_EVENT, "implesia:open-mobile-menu");
});
