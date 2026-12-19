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
import {
  getMySubscription,
  getPartnerAnalyticsOverview,
  type EffectivePlan,
  type PartnerAnalyticsOverview,
} from "@/lib/mart-api/dropshipper-hybrid";
import { getMyStore } from "@/lib/mart-api/dropshipper-store";
import { getIncompleteSidebarBadge } from "@/lib/dropshipper/ux-helpers";
import { LanguageSwitch } from "@/lib/i18n/language-switch";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

import {
  DROPSHIPPER_NAV_GROUPS,
  currentDropshipperPageTitle,
  isDropshipperNavActive,
} from "../_config/nav";

type DropshipperPortalContextValue = {
  profile: DropshipperProfile;
  settings: DropshippingSettingsSummary;
  subscription: EffectivePlan | null;
  storeSlug: string | null;
  storePublished: boolean;
  storePublishedAt: string | null;
  analyticsOverview: PartnerAnalyticsOverview | null;
  reloadProfile: () => void;
  setStoreState: (slug: string, isPublished: boolean, publishedAt: string | null) => void;
};

const DropshipperPortalContext = createContext<DropshipperPortalContextValue | null>(null);

export function useDropshipperPortal(): DropshipperPortalContextValue {
  const ctx = useContext(DropshipperPortalContext);
  if (!ctx) {
    throw new Error("useDropshipperPortal must be used within DropshipperShell");
  }
  return ctx;
}

function tierLabel(tier: DropshipperProfile["tier"]): string {
  if (tier === "trusted") return "Trusted Partner";
  if (tier === "pro") return "Pro Partner";
  return "New Seller";
}

export function DropshipperShell({ children }: { children: ReactNode }) {
  const { t, tx } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, logout } = useCustomerAuth();

  const isApplyRoute = pathname === "/dropshipper/apply";
  const [loading, setLoading] = useState(!isApplyRoute);
  const [profile, setProfile] = useState<DropshipperProfile | null>(null);
  const [settings, setSettings] = useState<DropshippingSettingsSummary | null>(null);
  const [subscription, setSubscription] = useState<EffectivePlan | null>(null);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);
  const [storePublished, setStorePublished] = useState(false);
  const [storePublishedAt, setStorePublishedAt] = useState<string | null>(null);
  const [analyticsOverview, setAnalyticsOverview] = useState<PartnerAnalyticsOverview | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    core: true,
    online_store: true,
    more: false,
  });

  useEffect(() => {
    if (isApplyRoute || authLoading) return;
    if (!isAuthenticated) {
      const nextPath =
        typeof window !== "undefined" ? window.location.pathname : "/dropshipper";
      router.replace(`/login?next=${encodeURIComponent(nextPath || "/dropshipper")}`);
      return;
    }
    let active = true;
    async function fetchMe() {
      setLoading(true);
      try {
        // Phase 15 perf: fire profile, subscription, and store fetches in parallel (1 roundtrip)
        const [meRes, subRes, storeRes] = await Promise.allSettled([
          getDropshipperMe(),
          getMySubscription(),
          getMyStore(),
        ]);
        if (!active) return;
        if (meRes.status !== "fulfilled") {
          router.replace("/dropshipper/apply");
          return;
        }
        const res = meRes.value;
        setSettings(res.settings);
        setProfile(res.profile);
        if (
          !res.profile ||
          res.profile.status === "pending" ||
          res.profile.status === "rejected"
        ) {
          router.replace("/dropshipper/apply");
          return;
        }
        if (subRes.status === "fulfilled") setSubscription(subRes.value);
        if (storeRes.status === "fulfilled") {
          setStoreSlug(storeRes.value.slug || null);
          setStorePublished(storeRes.value.isPublished);
          setStorePublishedAt(storeRes.value.publishedAt);
        } else {
          setStoreSlug(null);
          setStorePublished(false);
          setStorePublishedAt(null);
        }
        // Unblock portal shell immediately; hydrate heavy analytics overview in background
        setLoading(false);
        void getPartnerAnalyticsOverview()
          .then((overview) => {
            if (active) setAnalyticsOverview(overview);
          })
          .catch(() => {
            /* non-critical background hydration */
          });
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
  }, [authLoading, isApplyRoute, isAuthenticated, refreshTick, router]);

  if (isApplyRoute) {
    return <>{children}</>;
  }

  if (authLoading || loading || !profile || !settings) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
          <MaterialIcon name="storefront" className="animate-pulse text-[22px] text-[#0b5e56]" />
          {tx("Loading Partner Portal...")}
        </div>
      </div>
    );
  }

  if (profile.status === "suspended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md space-y-4 rounded-2xl border border-rose-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <MaterialIcon name="gpp_bad" className="text-[28px]" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">{tx("Partner Account Suspended")}</h1>
          <p className="text-sm text-slate-600">
            {tx("Your dropshipping account (")}<span className="font-semibold">{profile.shopName}</span>{tx(") is currently suspended.")}
            {profile.rejectionReason ? ` ${tx("Reason:")} ${profile.rejectionReason}` : ""}
          </p>
          <p className="rounded-xl border border-rose-100 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-800">
            {tx("While suspended, your public storefront is hidden and returns Not Found (404) to visitors until your account is reactivated.")}
          </p>
          <div className="flex justify-center gap-2.5 pt-2">
            <Link
              href="/dashboard/messages"
              className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094c45]"
            >
              {tx("Contact Support")}
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {tx("Back to Store")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const planName = subscription?.plan?.name ?? "Starter";
  const planSlug = subscription?.plan?.slug ?? "starter";
  const allowIncompleteRecovery = Boolean(subscription?.plan?.allow_incomplete_recovery);
  const incompleteBadge = getIncompleteSidebarBadge(
    allowIncompleteRecovery,
    analyticsOverview?.incomplete_open_count ?? 0,
  );
  const incompleteCount = incompleteBadge.count;
  const pendingPartnerCount = analyticsOverview?.pending_partner_count ?? 0;

  const showExpiryWarning = Boolean(
    subscription &&
      subscription.subscription &&
      subscription.plan.slug !== "starter" &&
      (subscription.in_grace_period ||
        (subscription.days_remaining !== null && subscription.days_remaining <= 7)),
  );

  const pageTitle = t(`nav.${currentDropshipperPageTitle(pathname)}`);
  const storeActionHref = storeSlug
    ? storePublished
      ? `/s/${storeSlug}`
      : `/preview/store/${storeSlug}`
    : "/dropshipper/storefront";
  const storeActionLabel = storeSlug
    ? storePublished
      ? t("partner.liveStore")
      : tx("Preview (draft)")
    : tx("Storefront Studio");

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const sidebarContent = (isMobile: boolean) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col border-r border-slate-200 bg-white">
        {/* Brand / Shop Header */}
        <div className="flex h-14 items-center justify-between gap-2 border-b border-slate-100 px-3">
          <Link href="/dropshipper" className="flex min-w-0 items-center gap-2.5">
            {profile.shopLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.shopLogoUrl}
                alt={profile.shopName}
                className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b5e56] text-xs font-bold text-white">
                {profile.shopName.slice(0, 2).toUpperCase()}
              </div>
            )}
            {!isCollapsed ? (
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold leading-tight text-slate-900">
                  {profile.shopName}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#d6f7f5] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0b5e56]">
                  {tx(tierLabel(profile.tier))}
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

        {/* Grouped Collapsible Nav */}
        <nav className="flex-1 space-y-2.5 overflow-y-auto px-2.5 py-3">
          {DROPSHIPPER_NAV_GROUPS.map((group) => {
            const isCollapsible = group.collapsible !== false;
            const hasActiveChild = group.items.some((item) => isDropshipperNavActive(pathname, item));
            const isOpen = !isCollapsible || (openGroups[group.id] ?? false) || hasActiveChild;
            return (
              <div key={group.id} className="space-y-0.5">
                {!isCollapsed ? (
                  isCollapsible ? (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
                    >
                      <span>{tx(group.label)}</span>
                      <MaterialIcon
                        name={isOpen ? "expand_more" : "chevron_right"}
                        className="text-[14px]"
                      />
                    </button>
                  ) : (
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {tx(group.label)}
                    </div>
                  )
                ) : null}

                {(isOpen || isCollapsed) &&
                  group.items.map((item) => {
                    const active = isDropshipperNavActive(pathname, item);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        title={isCollapsed ? t(`nav.${item.label}`) : undefined}
                        className={cn(
                          "group relative flex items-center rounded-lg text-[13px] font-medium transition-all",
                          isCollapsed ? "justify-center px-0 py-2" : "gap-2.5 px-2.5 py-1.5",
                          active
                            ? "bg-[#d6f7f5]/80 font-semibold text-[#0b5e56] ring-1 ring-inset ring-[#2bc0b5]/40"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                        )}
                      >
                        {active && !isCollapsed ? (
                          <span className="absolute -left-2.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#0b5e56]" />
                        ) : null}
                        <MaterialIcon
                          name={item.icon}
                          className={cn(
                            "shrink-0 text-[18px] transition-colors",
                            active
                              ? "text-[#0b5e56]"
                              : "text-slate-400 group-hover:text-slate-600",
                          )}
                        />
                        {!isCollapsed ? (
                          <span className="truncate">{t(`nav.${item.label}`)}</span>
                        ) : null}

                        {item.badge === "incomplete" && incompleteBadge.locked ? (
                          !isCollapsed ? (
                            <span className="ml-auto inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              <MaterialIcon name="lock" className="text-[11px]" />
                              {incompleteBadge.label}
                            </span>
                          ) : null
                        ) : item.badge === "incomplete" && incompleteCount > 0 ? (
                          <span
                            className={cn(
                              "rounded-full bg-amber-500 text-[10px] font-bold text-white tabular-nums",
                              isCollapsed
                                ? "absolute right-1 top-1 min-w-4 px-1 text-center leading-4"
                                : "ml-auto min-w-5 px-1.5 text-center leading-4",
                            )}
                          >
                            {incompleteCount > 99 ? "99+" : incompleteCount}
                          </span>
                        ) : null}

                        {item.badge === "plan" && !isCollapsed ? (
                          <span
                            className={cn(
                              "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase",
                              planSlug === "starter"
                                ? "bg-slate-100 text-slate-600"
                                : "bg-[#0b5e56] text-white",
                            )}
                          >
                            {planName}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        {/* Footer Actions */}
        <div className="space-y-1 border-t border-slate-100 p-2.5">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <MaterialIcon name="store" className="text-[17px] text-slate-400" />
            {!isCollapsed ? <span>{tx("Implesia Storefront")}</span> : null}
          </Link>
          <button
            type="button"
            onClick={() => void logout().then(() => router.replace("/"))}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            <MaterialIcon name="logout" className="text-[17px]" />
            {!isCollapsed ? <span>{tx("Sign Out")}</span> : null}
          </button>
        </div>
      </div>
    );
  };

  return (
    <DropshipperPortalContext.Provider
      value={{
        profile,
        settings,
        subscription,
        storeSlug,
        storePublished,
        storePublishedAt,
        analyticsOverview,
        reloadProfile: () => setRefreshTick((t) => t + 1),
        setStoreState: (nextSlug, nextPublished, nextPublishedAt) => {
          setStoreSlug(nextSlug || null);
          setStorePublished(nextPublished);
          setStorePublishedAt(nextPublishedAt);
        },
      }}
    >
      <div className="flex min-h-screen bg-slate-50/90 text-slate-900">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden shrink-0 transition-all duration-200 lg:block",
            collapsed ? "w-[64px]" : "w-60",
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
            <div className="h-full w-68" onClick={(e) => e.stopPropagation()}>
              {sidebarContent(true)}
            </div>
          </div>
        ) : null}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky Top Bar (Desktop + Mobile) */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:gap-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="shrink-0 rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
                aria-label={t("partner.menu")}
              >
                <MaterialIcon name="menu" className="text-[21px]" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{pageTitle}</p>
                <p className="hidden truncate text-[11px] text-slate-400 sm:block">
                  {t("partner.portal")} · {profile.shopName}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <LanguageSwitch />
              {/* Active Plan Pill */}
              <Link
                href="/dropshipper/billing"
                className={cn(
                  "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition sm:inline-flex",
                  planSlug === "starter"
                    ? "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0b5e56] hover:text-[#0b5e56]"
                    : "bg-[#d6f7f5] text-[#0b5e56] hover:bg-[#2bc0b5]/30",
                )}
              >
                <MaterialIcon name="workspace_premium" className="text-[14px]" />
                {planName} {t("partner.plan")}
              </Link>

              {/* Live Store / Draft Preview Button */}
              <Link
                href={storeActionHref}
                target={storeSlug ? "_blank" : undefined}
                rel={storeSlug ? "noopener noreferrer" : undefined}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#0b5e56] hover:text-[#0b5e56]"
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    storePublished ? "bg-emerald-500" : "bg-amber-400",
                  )}
                />
                <span className="hidden sm:inline">{storeActionLabel}</span>
                <MaterialIcon name="open_in_new" className="text-[14px]" />
              </Link>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                  aria-label={tx("Notifications")}
                >
                  <MaterialIcon name="notifications" className="text-[18px]" />
                  {pendingPartnerCount + incompleteCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white">
                      {pendingPartnerCount + incompleteCount}
                    </span>
                  ) : null}
                </button>
                {notifOpen ? (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-900">{tx("Action Alerts")}</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-slate-400 hover:text-slate-600"
                      >
                        {tx("Close")}
                      </button>
                    </div>
                    <div className="mt-2 space-y-1.5 text-xs">
                      <Link
                        href="/dropshipper/orders"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 hover:bg-[#d6f7f5]/40"
                      >
                        <span className="font-medium text-slate-700">{tx("Pending Confirmation")}</span>
                        <span className="rounded-full bg-[#0b5e56] px-2 py-0.5 text-[10px] font-bold text-white">
                          {pendingPartnerCount}
                        </span>
                      </Link>
                      {allowIncompleteRecovery ? (
                        <Link
                          href="/dropshipper/orders/incomplete"
                          onClick={() => setNotifOpen(false)}
                          className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 hover:bg-[#d6f7f5]/40"
                        >
                          <span className="font-medium text-slate-700">{tx("Open Incomplete Carts")}</span>
                          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                            {incompleteCount}
                          </span>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Quick Create CTA */}
              <Link
                href="/dropshipper/orders/new"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0b5e56] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#094c45]"
              >
                <MaterialIcon name="add" className="text-[15px]" />
                <span className="hidden sm:inline">{tx("Offline Order")}</span>
              </Link>
            </div>
          </header>

          {/* Post-Grace Order Hold Banner (Phase 3B) */}
          {subscription?.order_hold_active ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-950 sm:px-6">
              <div className="flex items-start gap-2 font-medium">
                <MaterialIcon name="block" className="mt-0.5 text-[18px] text-rose-600" />
                <span>
                  <strong>{tx("New orders are paused (plan expired).")}</strong>{" "}
                  {tx(
                    "Your storefront checkout and new offline orders are on hold until you renew. In-flight orders, deliveries, settlements, and wallet withdrawals continue normally.",
                  )}
                </span>
              </div>
              <Link
                href="/dropshipper/billing"
                className="rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-800"
              >
                {tx("Renew Plan Now")}
              </Link>
            </div>
          ) : null}

          {/* Expiry / 3-Day Grace Period Warning Banner */}
          {!subscription?.order_hold_active && showExpiryWarning && subscription ? (
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 text-xs sm:px-6",
                subscription.in_grace_period
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-amber-200 bg-amber-50 text-amber-900",
              )}
            >
              <div className="flex items-center gap-2 font-medium">
                <MaterialIcon name="warning" className="text-[17px]" />
                {subscription.in_grace_period ? (
                  <span>
                    {tx("Your")} <strong>{subscription.plan.name}</strong> {tx("plan has expired and is in the")}{" "}
                    <strong>{tx("3-Day Grace Period")}</strong>{tx(". Renew now to keep paid features active before soft downgrade to Starter.")}
                  </span>
                ) : (
                  <span>
                    {tx("Your")} <strong>{subscription.plan.name}</strong> {tx("plan expires in")}{" "}
                    <strong>{subscription.days_remaining} {tx("day(s)")}</strong>.
                  </span>
                )}
              </div>
              <Link
                href="/dropshipper/billing"
                className="rounded-lg bg-[#0b5e56] px-3 py-1 text-xs font-bold text-white hover:bg-[#094c45]"
              >
                {tx("Renew Now")}
              </Link>
            </div>
          ) : null}

          <main className="w-full flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">{children}</main>
        </div>
      </div>
    </DropshipperPortalContext.Provider>
  );
}
