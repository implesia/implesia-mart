"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useCustomerAuth } from "@/app/(client)/_providers/customer-auth-provider";
import {
  getDropshipperMe,
  type DropshipperProfile,
  type DropshippingSettingsSummary,
} from "@/lib/mart-api/dropshipper";
import { cn } from "@/lib/utils";

type DropshipperPortalContextValue = {
  profile: DropshipperProfile;
  settings: DropshippingSettingsSummary;
  reloadProfile: () => void;
};

const DropshipperPortalContext = createContext<DropshipperPortalContextValue | null>(null);

export function useDropshipperPortal(): DropshipperPortalContextValue {
  const ctx = useContext(DropshipperPortalContext);
  if (!ctx) {
    throw new Error("useDropshipperPortal must be used within DropshipperShell");
  }
  return ctx;
}

const NAV_ITEMS = [
  { href: "/dropshipper", label: "Overview", icon: "dashboard", exact: true },
  { href: "/dropshipper/catalog", label: "Product Catalog", icon: "inventory_2", exact: false },
  { href: "/dropshipper/orders/new", label: "Quick Order", icon: "add_shopping_cart", exact: true },
  { href: "/dropshipper/orders", label: "My Orders", icon: "receipt_long", exact: true },
  { href: "/dropshipper/wallet", label: "Wallet & Payouts", icon: "account_balance_wallet", exact: false },
  { href: "/dropshipper/messages", label: "Support Chat", icon: "forum", exact: false },
  { href: "/dropshipper/settings", label: "Shop Settings", icon: "tune", exact: false },
] as const;

function tierLabel(tier: DropshipperProfile["tier"]): string {
  if (tier === "trusted") return "Trusted Partner";
  if (tier === "pro") return "Pro Partner";
  return "New Seller";
}

export function DropshipperShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, logout } = useCustomerAuth();

  const isApplyRoute = pathname === "/dropshipper/apply";
  const [loading, setLoading] = useState(!isApplyRoute);
  const [profile, setProfile] = useState<DropshipperProfile | null>(null);
  const [settings, setSettings] = useState<DropshippingSettingsSummary | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (isApplyRoute || authLoading) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/dropshipper")}`);
      return;
    }
    let active = true;
    async function fetchMe() {
      setLoading(true);
      try {
        const res = await getDropshipperMe();
        if (!active) return;
        setSettings(res.settings);
        setProfile(res.profile);
        if (
          !res.profile ||
          res.profile.status === "pending" ||
          res.profile.status === "rejected"
        ) {
          router.replace("/dropshipper/apply");
        }
      } catch {
        if (active) router.replace("/dropshipper/apply");
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchMe();
    return () => {
      active = false;
    };
  }, [authLoading, isApplyRoute, isAuthenticated, pathname, refreshTick, router]);

  if (isApplyRoute) {
    return <>{children}</>;
  }

  if (authLoading || loading || !profile || !settings) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
          <MaterialIcon name="storefront" className="animate-pulse text-[22px] text-indigo-600" />
          Loading Partner Portal...
        </div>
      </div>
    );
  }

  if (profile.status === "suspended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-7 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <MaterialIcon name="gpp_bad" className="text-[28px]" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Partner Account Suspended</h1>
          <p className="text-sm text-slate-600">
            Your dropshipping account (<span className="font-semibold">{profile.shopName}</span>) is
            currently suspended.
            {profile.rejectionReason ? ` Reason: ${profile.rejectionReason}` : ""}
          </p>
          <div className="flex justify-center gap-2.5 pt-2">
            <Link
              href="/dashboard/messages"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Contact Support
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand / Shop Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-3.5">
        <Link href="/dropshipper" className="flex min-w-0 items-center gap-2.5">
          {profile.shopLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.shopLogoUrl}
              alt={profile.shopName}
              className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white">
              {profile.shopName.slice(0, 2).toUpperCase()}
            </div>
          )}
          {!collapsed || isMobile ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">{profile.shopName}</p>
              <span
                className={cn(
                  "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                  profile.tier === "trusted" || profile.tier === "pro"
                    ? "bg-indigo-50 text-indigo-700"
                    : "bg-sky-50 text-sky-700",
                )}
              >
                {tierLabel(profile.tier)}
              </span>
            </div>
          ) : null}
        </Link>
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <MaterialIcon
              name={collapsed ? "chevron_right" : "chevron_left"}
              className="text-[18px]"
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        )}
      </div>

      {/* Nav Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition",
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <MaterialIcon
                name={item.icon}
                className={cn("text-[19px] shrink-0", active ? "text-white" : "text-slate-400")}
              />
              {!collapsed || isMobile ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}

        {/* Milestone B Teaser */}
        <div
          className={cn(
            "mt-3 flex items-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-400 select-none",
          )}
          title="My Storefront — Coming Soon"
        >
          <MaterialIcon name="web" className="text-[18px] shrink-0 text-slate-400" />
          {!collapsed || isMobile ? (
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-500">My Storefront</p>
              <span className="inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600 uppercase">
                Coming Soon
              </span>
            </div>
          ) : null}
        </div>
      </nav>

      {/* Footer Actions */}
      <div className="border-t border-slate-100 p-2.5 space-y-1">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          <MaterialIcon name="store" className="text-[18px] text-slate-400" />
          {!collapsed || isMobile ? <span>Back to Storefront</span> : null}
        </Link>
        <button
          type="button"
          onClick={() => void logout().then(() => router.replace("/"))}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
        >
          <MaterialIcon name="logout" className="text-[18px]" />
          {!collapsed || isMobile ? <span>Sign Out</span> : null}
        </button>
      </div>
    </div>
  );

  return (
    <DropshipperPortalContext.Provider
      value={{
        profile,
        settings,
        reloadProfile: () => setRefreshTick((t) => t + 1),
      }}
    >
      <div className="flex min-h-screen bg-slate-50/90 text-slate-900">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden shrink-0 transition-all duration-200 lg:block",
            collapsed ? "w-[70px]" : "w-64",
          )}
        >
          <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div
            className="fixed inset-0 z-50 flex bg-black/40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <div className="h-full w-72" onClick={(e) => e.stopPropagation()}>
              {sidebarContent(true)}
            </div>
          </div>
        ) : null}

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Topbar */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
            >
              <MaterialIcon name="menu" className="text-[22px]" />
            </button>
            <span className="truncate text-sm font-bold text-slate-900">{profile.shopName}</span>
            <Link
              href="/dropshipper/orders/new"
              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white"
            >
              + Order
            </Link>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </DropshipperPortalContext.Provider>
  );
}
