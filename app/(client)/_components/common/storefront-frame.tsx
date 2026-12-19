"use client";

import { usePathname } from "next/navigation";

import { shouldShowMobileBottomNav } from "@/lib/mobile-bottom-nav";

import { CartDrawer } from "../cart/cart-drawer";
import { MobileBottomNav } from "./mobile-bottom-nav";

export function StorefrontFrame({
  children,
  header,
  footer,
  floating,
}: {
  children: React.ReactNode;
  header: React.ReactNode;
  footer: React.ReactNode;
  floating: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return children;
  }

  const hasBottomNav = shouldShowMobileBottomNav(pathname);

  return (
    <>
      {header}
      <div className={hasBottomNav ? "pb-16 md:pb-0" : undefined}>
        {children}
        {footer}
      </div>
      <CartDrawer />
      {floating}
      <MobileBottomNav />
    </>
  );
}
