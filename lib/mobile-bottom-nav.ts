/**
 * Pure route-scoping & slot metadata for the mobile app-like bottom navigation bar.
 * Shown ONLY on main public storefront `(client)` routes at `< md` (`md:hidden`).
 */

export const OPEN_MOBILE_MENU_EVENT = "implesia:open-mobile-menu";

export type MobileBottomNavSlotId = "home" | "products" | "cart" | "account" | "menu";

export type MobileBottomNavSlot = {
  id: MobileBottomNavSlotId;
  icon: string;
  labelEn: string;
  labelBn: string;
};

/** Exact 5 icon-only bottom navigation slots (Menu pinned bottom-right). */
export const MOBILE_BOTTOM_NAV_SLOTS: readonly MobileBottomNavSlot[] = [
  { id: "home", icon: "home", labelEn: "Home", labelBn: "হোম" },
  { id: "products", icon: "storefront", labelEn: "Products", labelBn: "পণ্যসমূহ" },
  { id: "cart", icon: "shopping_bag", labelEn: "Cart", labelBn: "কার্ট" },
  { id: "account", icon: "person", labelEn: "Account & Orders", labelBn: "অ্যাকাউন্ট ও অর্ডার" },
  { id: "menu", icon: "menu", labelEn: "Menu", labelBn: "মেনু" },
] as const;

const HIDDEN_PREFIXES = [
  "/admin",
  "/dropshipper",
  "/s/",
  "/preview",
  "/checkout",
] as const;

/**
 * Returns true when the fixed mobile bottom navigation bar should render.
 * Explicitly hidden on /admin/**, /dropshipper/**, /s/[slug]/**, /preview/**, and /checkout.
 */
export function shouldShowMobileBottomNav(pathname: string | null | undefined): boolean {
  const path = (pathname ?? "").trim();
  if (!path) return true;
  if (path === "/s") return false;
  for (const prefix of HIDDEN_PREFIXES) {
    if (prefix.endsWith("/")) {
      if (path.startsWith(prefix)) return false;
    } else if (path === prefix || path.startsWith(`${prefix}/`)) {
      return false;
    }
  }
  return true;
}

export function resolveMobileNavAccountHref(isAuthenticated: boolean): string {
  return isAuthenticated ? "/dashboard" : "/login";
}

export function isMobileBottomNavSlotActive(
  slot: MobileBottomNavSlotId,
  pathname: string | null | undefined,
): boolean {
  const path = (pathname ?? "/").trim() || "/";
  if (slot === "home") return path === "/";
  if (slot === "products") return path === "/products" || path.startsWith("/products/");
  if (slot === "account") {
    return (
      path === "/dashboard" ||
      path.startsWith("/dashboard/") ||
      path === "/login" ||
      path === "/register" ||
      path === "/order-status"
    );
  }
  return false;
}
