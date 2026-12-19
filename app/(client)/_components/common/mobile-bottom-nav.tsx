"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useI18n } from "@/lib/i18n/provider";
import {
  MOBILE_BOTTOM_NAV_SLOTS,
  OPEN_MOBILE_MENU_EVENT,
  isMobileBottomNavSlotActive,
  resolveMobileNavAccountHref,
  shouldShowMobileBottomNav,
} from "@/lib/mobile-bottom-nav";
import { cn } from "@/lib/utils";

import { useCart } from "../../_providers/cart-provider";
import { useOptionalCustomerAuth } from "../../_providers/customer-auth-provider";
import { MaterialIcon } from "./material-icon";

/**
 * Native mobile app-like fixed bottom navigation bar (`md:hidden`).
 * Strictly 5 icon-only items (no visible text labels; full aria-label & title accessibility):
 *   1. Home (/)
 *   2. Products (/products)
 *   3. Cart (opens CartDrawer + live item count badge)
 *   4. Account / Orders (/dashboard when signed in, /login otherwise)
 *   5. Menu (bottom-right — opens right-side slide-over drawer)
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const { itemCount, openCart } = useCart();
  const auth = useOptionalCustomerAuth();
  const isAuthenticated = auth?.isAuthenticated ?? false;

  if (!shouldShowMobileBottomNav(pathname)) {
    return null;
  }

  const accountHref = resolveMobileNavAccountHref(isAuthenticated);

  function handleOpenMenu() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(OPEN_MOBILE_MENU_EVENT));
    }
  }

  return (
    <nav
      aria-label={isBn ? "মোবাইল নেভিগেশন" : "Mobile navigation"}
      data-testid="mobile-bottom-nav"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-lg md:hidden dark:border-white/10 dark:bg-[#121a19]/95"
    >
      <div className="grid h-14 grid-cols-5 items-center">
        {MOBILE_BOTTOM_NAV_SLOTS.map((slot) => {
          const label = isBn ? slot.labelBn : slot.labelEn;
          const active = isMobileBottomNavSlotActive(slot.id, pathname);
          const itemClasses = cn(
            "relative flex h-full w-full items-center justify-center transition-colors active:scale-95",
            active
              ? "text-[#0b5e56] dark:text-[#2bc0b5]"
              : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white",
          );

          const indicator = active ? (
            <span
              aria-hidden
              className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-b-full bg-[#0b5e56] dark:bg-[#2bc0b5]"
            />
          ) : null;

          if (slot.id === "home") {
            return (
              <Link
                key={slot.id}
                href="/"
                aria-label={label}
                title={label}
                aria-current={active ? "page" : undefined}
                className={itemClasses}
              >
                {indicator}
                <MaterialIcon name={slot.icon} className="text-[24px]" />
              </Link>
            );
          }

          if (slot.id === "products") {
            return (
              <Link
                key={slot.id}
                href="/products"
                aria-label={label}
                title={label}
                aria-current={active ? "page" : undefined}
                className={itemClasses}
              >
                {indicator}
                <MaterialIcon name={slot.icon} className="text-[24px]" />
              </Link>
            );
          }

          if (slot.id === "cart") {
            return (
              <button
                key={slot.id}
                type="button"
                onClick={openCart}
                aria-label={
                  itemCount > 0 ? `${label} (${itemCount})` : label
                }
                title={label}
                className={itemClasses}
              >
                <span className="relative inline-flex items-center justify-center">
                  <MaterialIcon name={slot.icon} className="text-[24px]" />
                  {itemCount > 0 ? (
                    <span
                      aria-hidden
                      className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0b5e56] px-1 text-[10px] font-bold leading-none text-white tabular-nums"
                    >
                      {itemCount > 99 ? "99+" : itemCount}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          }

          if (slot.id === "account") {
            return (
              <Link
                key={slot.id}
                href={accountHref}
                aria-label={label}
                title={label}
                aria-current={active ? "page" : undefined}
                className={itemClasses}
              >
                {indicator}
                <MaterialIcon name={slot.icon} className="text-[24px]" />
              </Link>
            );
          }

          // Slot 5 (bottom-right): Menu — opens right-side slide-over drawer
          return (
            <button
              key={slot.id}
              type="button"
              onClick={handleOpenMenu}
              aria-label={label}
              title={label}
              aria-haspopup="dialog"
              data-testid="mobile-bottom-nav-menu"
              className={itemClasses}
            >
              <MaterialIcon name={slot.icon} className="text-[24px]" />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
