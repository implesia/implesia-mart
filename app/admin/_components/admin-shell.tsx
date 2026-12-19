"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, useRef } from "react";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  canReadModule,
  canWriteModule,
  hasMinRole,
  isStaffRole,
  moduleForAdminPath,
  parsePermissionsMap,
  resolveModuleAccess,
  type ModulePermissionsMap,
} from "@/lib/admin/staff-role";
import { LanguageSwitch } from "@/lib/i18n/language-switch";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";
import { MartApiError, logoutMart } from "@/lib/mart-api/products";
import { INQUIRIES_CHANGED, getInquiryCounts } from "@/lib/mart-api/inquiries";
import { getAdminCommunicationSummary } from "@/lib/mart-api/admin-communication";
import { ADMIN_COMMUNICATION_CHANGED } from "@/lib/mart-api/communication";
import { useRealtimeEvent } from "@/lib/realtime/use-realtime";
import { resetSharedRealtimeClients } from "@/lib/realtime/ws-client";
import {
  clearSession,
  dropStoredTokens,
  markPasswordChanged,
  readSession,
  readStoredRefreshToken,
  writeSession,
  type AdminSession,
} from "@/lib/mart-mock/store";

import { ChangePasswordDialog } from "./change-password-dialog";
import {
  AdminChatAlertsProvider,
  AdminChatBell,
  useAdminChatAlerts,
} from "./communication/admin-chat-alerts-provider";
import { ConfirmDeleteProvider } from "./confirm-delete";
import {
  DropshippingBadge,
  DropshippingBadgesProvider,
} from "./dropshipping-badges-provider";
import { OrderAlertBadge, OrderAlertBell } from "./order-alerts/order-alert-bell";
import { OrderAlertHint, OrderAlertsProvider } from "./order-alerts/order-alerts-provider";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  ADMIN_NAV,
  adminBackHref,
  currentAdminPage,
  isAdminBranchActive,
  isAdminNavActive,
  isWideAdminPath,
  type AdminNavItem,
} from "../_config/nav";

const SIDEBAR_KEY = "implesia.admin.sidebar.collapsed";
const SIDEBAR_EVENT = "implesia-admin-sidebar";
const SESSION_EVENT = "implesia-admin-session";
const SESSION_REFRESH_LOCK_KEY = "implesia.admin.session.refresh.at";
const PROACTIVE_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const PROACTIVE_REFRESH_DEDUPE_MS = 25 * 60 * 1000;

function emptySubscribe() {
  return () => {};
}

function subscribeSession(onStoreChange: () => void) {
  window.addEventListener(SESSION_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SESSION_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeSidebar(onStoreChange: () => void) {
  window.addEventListener(SIDEBAR_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SIDEBAR_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

let sessionCache: AdminSession | null | undefined;
let sessionCacheKey = "";

function getSessionSnapshot() {
  const next = readSession();
  const nextKey = next
    ? `${next.email}|${next.role ?? ""}|${JSON.stringify(next.permissions ?? {})}`
    : "";
  if (sessionCache !== undefined && nextKey === sessionCacheKey) {
    return sessionCache;
  }
  sessionCacheKey = nextKey;
  sessionCache = next;
  return next;
}

let collapsedCache: { raw: string | null; value: boolean } | null = null;

function getCollapsedSnapshot() {
  const raw = window.localStorage.getItem(SIDEBAR_KEY);
  if (collapsedCache?.raw === raw) return collapsedCache.value;
  const value = raw === "1";
  collapsedCache = { raw, value };
  return value;
}

function writeCollapsed(collapsed: boolean) {
  window.localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
  collapsedCache = null;
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

/** Count of new inquiries; refreshed on focus, every minute and after an admin change. */
function InquiryBadge({ collapsed }: { collapsed: boolean }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void getInquiryCounts().then((counts) => {
        if (alive && counts) setCount(counts.new);
      });
    load();
    const id = window.setInterval(load, 60_000);
    window.addEventListener(INQUIRIES_CHANGED, load);
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener(INQUIRIES_CHANGED, load);
      window.removeEventListener("focus", load);
    };
  }, []);
  if (!count) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span
      aria-label={`${count} new`}
      className={cn(
        "rounded-full bg-amber-500 text-[11px] font-bold text-white tabular-nums",
        collapsed ? "absolute top-1 right-1 min-w-4 px-1 leading-4" : "ml-auto min-w-5 px-1.5 text-center leading-5",
      )}
    >
      {label}
    </span>
  );
}

/** Count of unread live communication threads; synced via admin WS + fallback polling. */
function CommunicationBadge({
  collapsed,
  channel = "all",
}: {
  collapsed: boolean;
  channel?: "all" | "customer" | "seller" | "dropshipper";
}) {
  const { enabled } = useAdminChatAlerts();
  const [count, setCount] = useState(0);
  const authStoppedRef = useRef(false);

  const pickCount = (summary: Awaited<ReturnType<typeof getAdminCommunicationSummary>>) => {
    if (channel === "all") return summary.unreadConversationsCount;
    return summary.byChannel?.[channel]?.unreadConversations ?? 0;
  };

  const load = () => {
    if (!enabled || authStoppedRef.current) return;
    void getAdminCommunicationSummary()
      .then((summary) => {
        if (!authStoppedRef.current) setCount(pickCount(summary));
      })
      .catch((err: unknown) => {
        if (err instanceof MartApiError && err.code === "unauthorized") {
          authStoppedRef.current = true;
        }
      });
  };

  useRealtimeEvent("admin", "message.created", load, enabled);
  useRealtimeEvent("admin", "conversation.updated", load, enabled);

  useEffect(() => {
    if (!enabled) return;
    authStoppedRef.current = false;
    let alive = true;
    const sync = () => {
      if (!alive || authStoppedRef.current) return;
      void getAdminCommunicationSummary()
        .then((summary) => {
          if (alive && !authStoppedRef.current) setCount(pickCount(summary));
        })
        .catch((err: unknown) => {
          if (err instanceof MartApiError && err.code === "unauthorized") {
            authStoppedRef.current = true;
            window.clearInterval(id);
          }
        });
    };
    sync();
    const id = window.setInterval(sync, 60_000);
    window.addEventListener(ADMIN_COMMUNICATION_CHANGED, sync);
    window.addEventListener("focus", sync);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener(ADMIN_COMMUNICATION_CHANGED, sync);
      window.removeEventListener("focus", sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, enabled]);

  if (!count) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span
      aria-label={`${count} unread conversations`}
      className={cn(
        "rounded-full bg-indigo-600 text-[11px] font-bold text-white tabular-nums",
        collapsed
          ? "absolute top-1 right-1 min-w-4 px-1 leading-4"
          : "ml-auto min-w-5 px-1.5 text-center leading-5",
      )}
    >
      {label}
    </span>
  );
}

function renderNavBadge(badge: AdminNavItem["badge"], collapsed: boolean) {
  if (!badge) return null;
  if (badge === "inquiries") return <InquiryBadge collapsed={collapsed} />;
  if (badge === "orders") return <OrderAlertBadge collapsed={collapsed} />;
  if (badge === "communication") return <CommunicationBadge collapsed={collapsed} channel="all" />;
  if (badge === "communication_customer") {
    return <CommunicationBadge collapsed={collapsed} channel="customer" />;
  }
  if (badge === "communication_seller") {
    return <CommunicationBadge collapsed={collapsed} channel="seller" />;
  }
  if (badge === "communication_dropshipper") {
    return <CommunicationBadge collapsed={collapsed} channel="dropshipper" />;
  }
  if (
    badge === "dropshipping_total" ||
    badge === "dropshipping_partners" ||
    badge === "dropshipping_plans" ||
    badge === "dropshipping_payouts" ||
    badge === "dropshipping_topups"
  ) {
    return <DropshippingBadge kind={badge} collapsed={collapsed} />;
  }
  return null;
}

// dashbaord sidebar link
function NavLink({
  item,
  pathname,
  searchString,
  siblings,
  collapsed,
  onNavigate,
  nested = false,
  forceActive,
}: {
  item: AdminNavItem;
  pathname: string;
  searchString?: string;
  siblings?: AdminNavItem[];
  collapsed: boolean;
  onNavigate?: () => void;
  nested?: boolean;
  forceActive?: boolean;
}) {
  const { t } = useI18n();
  const active = forceActive ?? isAdminNavActive(pathname, item, searchString, siblings);
  const label = t(`nav.${item.label}`);

  return (
    <Link
      href={item.href}
      title={label}
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center rounded-lg text-sm font-medium transition-all duration-200",
        collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2",
        nested && !collapsed && "py-1.5 text-[13px]",
        active
          ? "bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-inset ring-indigo-100"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
      )}
    >
      {/* Active Left Accent Bar */}
      {active && !collapsed && (
        <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-indigo-600" />
      )}

      {/* Icon */}
      <MaterialIcon
        name={item.icon}
        className={cn(
          "shrink-0 transition-colors",
          nested ? "text-[18px]" : "text-[20px]",
          active 
            ? "text-indigo-600" 
            : "text-slate-400 group-hover:text-slate-600"
        )}
      />

      {/* Label */}
      <span className={cn("truncate", collapsed && "sr-only")}>
        {label}
      </span>

      {/* Badges */}
      {renderNavBadge(item.badge, collapsed)}
    </Link>
  );
}

function navItemKey(item: AdminNavItem) {
  return item.id ?? item.href;
}

function NavBranch({
  item,
  pathname,
  searchString,
  siblings,
  collapsed,
  onNavigate,
  openMap,
  onToggle,
  nested = false,
}: {
  item: AdminNavItem;
  pathname: string;
  searchString?: string;
  siblings?: AdminNavItem[];
  collapsed: boolean;
  onNavigate?: () => void;
  openMap: Record<string, boolean>;
  onToggle: (key: string) => void;
  nested?: boolean;
}) {
  const { t } = useI18n();
  const label = t(`nav.${item.label}`);
  const children = item.children ?? [];
  const branchActive = isAdminBranchActive(pathname, item, searchString);
  const key = navItemKey(item);
  const open = Boolean(openMap[key]);

  if (children.length === 0 || collapsed) {
    return (
      <NavLink
        item={item}
        pathname={pathname}
        searchString={searchString}
        siblings={siblings}
        collapsed={collapsed}
        onNavigate={onNavigate}
        nested={nested}
        forceActive={children.length === 0 ? undefined : branchActive}
      />
    );
  }

  return (
    <div>
      {item.toggleOnly ? (
        <button
          type="button"
          onClick={() => onToggle(key)}
          aria-expanded={open}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors",
            branchActive
              ? "bg-indigo-50/80 text-indigo-700"
              : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950",
          )}
        >
          <MaterialIcon
            name={item.icon}
            className={cn("text-[20px]", branchActive ? "text-indigo-600" : "text-slate-400")}
          />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <MaterialIcon
            name={open ? "expand_less" : "expand_more"}
            className="text-[20px] shrink-0 text-neutral-500"
          />
        </button>
      ) : (
        <div
          className={cn(
            "flex items-center rounded-xl",
            branchActive && "bg-neutral-50",
          )}
        >
          <Link
            href={item.href}
            title={label}
            onClick={onNavigate}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 font-medium transition-colors",
              nested ? "py-1.5 text-[13px]" : "py-2 text-sm",
              isAdminNavActive(pathname, item, searchString, siblings)
                ? "text-primary"
                : branchActive
                  ? "text-neutral-950"
                  : "text-neutral-600 hover:text-neutral-950",
            )}
          >
            <MaterialIcon name={item.icon} className={nested ? "text-[18px]" : "text-[20px]"} />
            <span className="truncate">{label}</span>
            {renderNavBadge(item.badge, false)}
          </Link>
          <button
            type="button"
            onClick={() => onToggle(key)}
            aria-expanded={open}
            aria-label={open ? t("admin.hideSections") : t("admin.showSections")}
            className="mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
          >
            <MaterialIcon
              name={open ? "expand_less" : "expand_more"}
              className="text-[20px]"
            />
          </button>
        </div>
      )}
      {open ? (
        <div className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l border-neutral-200 pl-2">
          {children.map((child) => (
            <NavBranch
              key={navItemKey(child)}
              item={child}
              pathname={pathname}
              searchString={searchString}
              siblings={children}
              collapsed={false}
              onNavigate={onNavigate}
              openMap={openMap}
              onToggle={onToggle}
              nested
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function collectOpenBranches(
  pathname: string,
  searchString: string,
  items: AdminNavItem[],
  acc: Record<string, boolean>,
) {
  for (const item of items) {
    if (item.children?.length && isAdminBranchActive(pathname, item, searchString)) {
      acc[navItemKey(item)] = true;
      collectOpenBranches(pathname, searchString, item.children, acc);
    }
  }
}

function openMapForPath(pathname: string, searchString = "") {
  const next: Record<string, boolean> = {};
  for (const group of ADMIN_NAV) {
    collectOpenBranches(pathname, searchString, group.items, next);
  }
  return next;
}

function filterNavItems(
  items: AdminNavItem[],
  role: AdminSession["role"],
  permissions: ModulePermissionsMap | null | undefined,
): AdminNavItem[] {
  return items
    .filter((item) => canSeeNavItem(item, role, permissions))
    .map((item) => ({
      ...item,
      children: item.children
        ? filterNavItems(item.children, role, permissions)
        : undefined,
    }));
}

function canSeeNavItem(
  item: { minRole?: AdminNavItem["minRole"]; module?: AdminNavItem["module"]; requiresWrite?: boolean },
  role: AdminSession["role"],
  permissions: ModulePermissionsMap | null | undefined,
): boolean {
  if (item.minRole && !hasMinRole(role, item.minRole)) return false;
  if (item.module) {
    return item.requiresWrite
      ? canWriteModule(role, permissions, item.module)
      : canReadModule(role, permissions, item.module);
  }
  return true;
}

function SidebarNav(props: {
  pathname: string;
  role: AdminSession["role"];
  permissions: ModulePermissionsMap | null | undefined;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  return (
    <Suspense fallback={<SidebarNavInner {...props} searchString="" />}>
      <SidebarNavWithSearch {...props} />
    </Suspense>
  );
}

function SidebarNavWithSearch(props: {
  pathname: string;
  role: AdminSession["role"];
  permissions: ModulePermissionsMap | null | undefined;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const searchParams = useSearchParams();
  return <SidebarNavInner {...props} searchString={searchParams.toString()} />;
}

function SidebarNavInner({
  pathname,
  searchString,
  role,
  permissions,
  onNavigate,
  collapsed = false,
}: {
  pathname: string;
  searchString: string;
  role: AdminSession["role"];
  permissions: ModulePermissionsMap | null | undefined;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const { t, tx } = useI18n();
  const navLocationKey = `${pathname}?${searchString}`;
  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() =>
    openMapForPath(pathname, searchString),
  );
  const [openForPath, setOpenForPath] = useState(navLocationKey);
  if (navLocationKey !== openForPath) {
    setOpenForPath(navLocationKey);
    setOpenMap((prev) => ({ ...prev, ...openMapForPath(pathname, searchString) }));
  }

  const visibleGroups = ADMIN_NAV.filter((group) =>
    canSeeNavItem(group, role, permissions),
  )
    .map((group) => ({
      ...group,
      items: filterNavItems(group.items, role, permissions),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          "flex h-16 items-center border-b border-neutral-200",
          collapsed ? "justify-center px-2" : "gap-2 px-4",
        )}
      >
        <Link
          href="/admin"
          aria-label={tx("Implesia Mart")}
          title={tx("Implesia Mart")}
          className={cn(
            "block shrink-0 overflow-hidden",
            collapsed ? "size-9" : "h-9",
          )}
        >
          <Image
            src="/images/common/logo.png"
            alt=""
            width={991}
            height={252}
            priority
            className="h-9 w-auto max-w-none"
          />
        </Link>
        {collapsed ? null : (
          <span className="text-xs text-neutral-500">{t("nav.Admin")}</span>
        )}
      </div>
      <nav
        className={cn(
          "flex flex-1 flex-col overflow-y-auto",
          collapsed ? "gap-2 p-2" : "gap-2.5 p-3",
        )}
      >
        {visibleGroups.map((group) => {
          const singleBranch =
            group.items.length === 1 &&
            Boolean(group.items[0].children?.length) &&
            group.items[0].label === group.title;
          return (
            <div key={group.title}>
              {collapsed ? (
                <div className="mx-1 mb-1 h-px bg-neutral-200" />
              ) : singleBranch ? null : (
                <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.16em] text-neutral-400 uppercase">
                  {t(`nav.${group.title}`)}
                </p>
              )}
              <div
                className={cn("flex flex-col", collapsed ? "gap-1" : "gap-0.5")}
              >
                {group.items.map((item) => (
                  <NavBranch
                    key={navItemKey(item)}
                    item={item}
                    pathname={pathname}
                    searchString={searchString}
                    siblings={group.items}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                    openMap={openMap}
                    onToggle={(key) =>
                      setOpenMap((prev) => ({
                        ...prev,
                        [key]: !prev[key],
                      }))
                    }
                  />
                ))}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

function AdminHeader({
  pathname,
  session,
  collapsed,
  onToggleSidebar,
  onOpenMenu,
  onChangePassword,
  onLogout,
}: {
  pathname: string;
  session: AdminSession;
  collapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMenu: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
}) {
  const { t, tx } = useI18n();
  const page = currentAdminPage(pathname);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    if (profileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [profileOpen]);

  // Close dropdown on Escape key
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }
    if (profileOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [profileOpen]);

  // Get user initial for avatar
  const initial = session.email?.charAt(0).toUpperCase() || "A";
  const displayName = session.email?.split("@")[0] || "Admin";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/80 px-3 backdrop-blur-md print:hidden sm:px-4">
      
      {/* Mobile Menu Toggle (Drawer Icon) */}
      <button
        type="button"
        onClick={onOpenMenu}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 lg:hidden"
        aria-label={t("admin.openMenu")}
      >
        <MaterialIcon name="menu" className="text-[22px]" />
      </button>

      {/* Desktop Sidebar Toggle (Drawer Icon) */}
      <button
        type="button"
        onClick={onToggleSidebar}
        className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 lg:inline-flex"
        aria-label={collapsed ? t("admin.openMenu") : t("admin.closeMenu")}
        aria-pressed={collapsed}
      >
        <MaterialIcon
          name={collapsed ? "menu" : "menu_open"}
          className="text-[22px]"
        />
      </button>

      {/* Page Breadcrumb */}
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {t(`nav.${page.group}`)}
        </p>
        <p className="truncate text-sm font-semibold text-slate-900">
          {t(`nav.${page.label}`)}
        </p>
      </div>

      {/* Right Side Actions */}
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <LanguageSwitch />

        {/* Chat Messages Bell */}
        <AdminChatBell />

        {/* Notification Bell */}
        <OrderAlertBell />

        {/* Profile Dropdown */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="group flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 sm:pr-2.5"
            aria-expanded={profileOpen}
            aria-haspopup="true"
            aria-label={t("admin.profile")}
          >
            {/* Avatar Circle */}
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2bc0b5] text-xs font-bold text-white shadow-sm ring-2 ring-white">
              {initial}
            </span>
            
            {/* Name (Desktop Only) */}
            <span className="hidden text-left sm:block">
              <span className="block max-w-[100px] truncate text-xs font-semibold leading-tight text-slate-900">
                {displayName}
              </span>
              <span className="block max-w-[120px] truncate text-[10px] font-medium leading-tight text-slate-500">
                {session.role === "superadmin"
                  ? tx("Super Admin")
                  : session.role === "editor"
                    ? tx("Editor")
                    : session.role === "viewer"
                      ? tx("Viewer")
                      : session.role
                        ? session.role
                            .replaceAll("_", " ")
                            .replace(/\b\w/g, (c) => c.toUpperCase())
                        : tx("Administrator")}
              </span>
            </span>
            
            {/* Chevron */}
            <MaterialIcon
              name="expand_more"
              className={`hidden text-[18px] text-slate-400 transition-transform duration-200 sm:block ${profileOpen ? "rotate-180" : ""}`}
            />
          </button>

          {/* Dropdown Menu */}
          {profileOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 origin-top-right animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50">
                
                {/* User Info Header */}
                <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t("admin.signedIn")}
                  </p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                    {session.email}
                  </p>
                </div>

                {/* Menu Items */}
                <div className="p-1.5">
                  {/* My Profile (placeholder) */}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      // Route to profile if available
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                  >
                    <MaterialIcon name="person" className="text-[18px] text-slate-400" />
                    {t("nav.My profile")}
                  </button>

                  {/* Settings (placeholder) */}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      // Route to settings if available
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                  >
                    <MaterialIcon name="settings" className="text-[18px] text-slate-400" />
                    {t("nav.Settings")}
                  </button>

                  {/* Change Password */}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onChangePassword();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                  >
                    <MaterialIcon name="key" className="text-[18px] text-slate-400" />
                    {t("admin.changePassword")}
                  </button>
                </div>

                {/* Logout (Separated) */}
                <div className="border-t border-slate-100 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                  >
                    <MaterialIcon name="logout" className="text-[18px]" />
                    {t("admin.logout")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { t, tx } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    () => null,
  );
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getCollapsedSnapshot,
    () => false,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const isLogin = pathname === "/admin/login";
  const wide = isWideAdminPath(pathname);
  const backHref = adminBackHref(pathname);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const leftover = readStoredRefreshToken();
      if (leftover) {
        try {
          const revoked = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: leftover }),
          });
          if (revoked.ok) dropStoredTokens();
        } catch {
          /* Keep the stored token so the next visit can revoke it. */
        }
      }
      if (cancelled) return;
      try {
        const response = await fetch("/api/auth/session", {
          credentials: "same-origin",
        });
        if (cancelled) return;
        if (response.ok) {
          const body = (await response.json()) as {
            email?: string;
            role?: string;
            permissions?: unknown;
          };
          if (body.email && isStaffRole(body.role)) {
            writeSession(body.email, body.role, parsePermissionsMap(body.permissions));
            return;
          }
          clearSession();
          sessionCache = null;
          window.dispatchEvent(new Event(SESSION_EVENT));
          return;
        }
        if (response.status === 401 || response.status === 403) {
          clearSession();
          sessionCache = null;
          window.dispatchEvent(new Event(SESSION_EVENT));
        }
      } catch {
        /* Keep the existing session on transient network blips. */
      } finally {
        if (!cancelled) setChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // Proactive silent session refresh on the leader tab every 30 minutes (before 60m expiry).
  useEffect(() => {
    if (!hydrated || !session || isLogin) return;
    let stopped = false;

    async function silentRefresh() {
      if (stopped || document.visibilityState === "hidden") return;
      const now = Date.now();
      try {
        const last = Number(window.localStorage.getItem(SESSION_REFRESH_LOCK_KEY) || "0");
        if (now - last < PROACTIVE_REFRESH_DEDUPE_MS) return;
        window.localStorage.setItem(SESSION_REFRESH_LOCK_KEY, String(now));
      } catch {
        /* localStorage unavailable; still safe to refresh */
      }
      try {
        const response = await fetch("/api/auth/session", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (stopped) return;
        if (response.ok) {
          const body = (await response.json()) as {
            email?: string;
            role?: string;
            permissions?: unknown;
          };
          if (body.email && isStaffRole(body.role)) {
            writeSession(body.email, body.role, parsePermissionsMap(body.permissions));
          }
        } else if (response.status === 401 || response.status === 403) {
          clearSession();
          sessionCache = null;
          window.dispatchEvent(new Event(SESSION_EVENT));
        }
      } catch {
        /* Ignore transient network errors; never auto-logout on a blip. */
      }
    }

    const timer = window.setInterval(() => {
      void silentRefresh();
    }, PROACTIVE_REFRESH_INTERVAL_MS);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [hydrated, isLogin, session]);

  const hasValidStaffSession = Boolean(session && isStaffRole(session.role));

  useEffect(() => {
    if (!hydrated || !checked) return;
    if (pathname === "/admin/login") {
      if (hasValidStaffSession) router.replace("/admin");
      return;
    }
    if (!hasValidStaffSession) router.replace("/admin/login");
  }, [checked, hasValidStaffSession, hydrated, pathname, router]);

  function toggleSidebar() {
    writeCollapsed(!collapsed);
  }

  const [signingOut, setSigningOut] = useState(false);

  async function logout() {
    setLogoutError("");
    setSigningOut(true);
    resetSharedRealtimeClients();
    try {
      await logoutMart();
    } catch (error) {
      setSigningOut(false);
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Sign out did not finish. You are still signed in.",
      );
      return;
    }
    sessionCache = null;
    window.dispatchEvent(new Event(SESSION_EVENT));
    setMenuOpen(false);
    setPasswordOpen(false);
    router.replace("/admin/login");
  }

  async function finishPasswordChange() {
    markPasswordChanged();
    setSigningOut(true);
    resetSharedRealtimeClients();
    try {
      await logoutMart();
    } catch {
      clearSession();
    }
    sessionCache = null;
    window.dispatchEvent(new Event(SESSION_EVENT));
    setMenuOpen(false);
    setPasswordOpen(false);
    router.replace("/admin/login");
  }

  if (!hydrated || !checked) {
    return (
      <div className="force-light flex min-h-dvh items-center justify-center bg-slate-50">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
      </div>
    );
  }

  if (isLogin) {
    if (hasValidStaffSession) {
      return <div className="force-light min-h-dvh bg-slate-50" />;
    }
    return (
      <div className="force-light min-h-dvh bg-slate-50 text-slate-900">
        {children}
      </div>
    );
  }

  if (!hasValidStaffSession || !session) {
    return <div className="force-light min-h-dvh bg-slate-50" />;
  }

  const isRbacRestricted =
    pathname.startsWith("/admin/rbac") && session.role !== "superadmin";
  const currentModule = moduleForAdminPath(pathname);
  const currentModuleAccess = currentModule
    ? resolveModuleAccess(session.role, session.permissions, currentModule)
    : "full";
  const isModuleRestricted =
    !isRbacRestricted && Boolean(currentModule && currentModuleAccess === "none");
  const isCurrentModuleReadOnly =
    session.role !== "superadmin" &&
    Boolean(currentModule) &&
    currentModuleAccess === "read_only";

  return (
    <ConfirmDeleteProvider>
      <OrderAlertsProvider enabled={!signingOut}>
        <AdminChatAlertsProvider enabled={!signingOut}>
          <DropshippingBadgesProvider
            enabled={!signingOut && canReadModule(session.role, session.permissions, "dropshipping")}
          >
        <div className="force-light min-h-dvh bg-slate-50/80 text-slate-900">
          
          {/* Desktop Sidebar */}
          <aside
            className={cn(
              "fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200 bg-white shadow-sm transition-[width] duration-200 ease-in-out print:hidden lg:block",
              collapsed ? "w-[4.5rem]" : "w-64",
            )}
          >
            <SidebarNav
              pathname={pathname}
              role={session.role}
              permissions={session.permissions}
              collapsed={collapsed}
            />
          </aside>

          {/* Mobile Sidebar (Sheet) */}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetContent
              side="left"
              showCloseButton
              className="force-light w-72 max-w-[85vw] border-slate-200 bg-white p-0 text-slate-900"
            >
              <SidebarNav
                pathname={pathname}
                role={session.role}
                permissions={session.permissions}
                onNavigate={() => setMenuOpen(false)}
              />
            </SheetContent>
          </Sheet>

          {/* Main Content Area */}
          <div
            className={cn(
              "flex min-h-dvh min-w-0 flex-col transition-[padding] duration-200 ease-in-out print:pl-0",
              collapsed ? "lg:pl-[4.5rem]" : "lg:pl-64",
            )}
          >
            <AdminHeader
              pathname={pathname}
              session={session}
              collapsed={collapsed}
              onToggleSidebar={toggleSidebar}
              onOpenMenu={() => setMenuOpen(true)}
              onChangePassword={() => setPasswordOpen(true)}
              onLogout={() => void logout()}
            />
            
            <OrderAlertHint />

            {isCurrentModuleReadOnly ? (
              <div className="flex items-center gap-2 border-b border-amber-200/80 bg-amber-50/90 px-4 py-1.5 text-xs font-medium text-amber-900 print:hidden">
                <MaterialIcon name="visibility" className="text-[16px] text-amber-700" />
                <span>{t("admin.readOnly")}</span>
              </div>
            ) : null}
            
            {logoutError ? (
              <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5">
                <p role="alert" className="text-sm font-medium text-rose-700">
                  {logoutError}
                </p>
              </div>
            ) : null}

            <main
              className={cn(
                "w-full flex-1 print:p-0",
                wide
                  ? "px-4 py-4 sm:px-5 lg:px-6"
                  : "mx-auto px-4 py-5 sm:py-6 print:max-w-none",
              )}
            >
              {isRbacRestricted || isModuleRestricted ? (
                <div className="mx-auto my-12 max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <MaterialIcon name="lock" className="text-[26px]" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {isRbacRestricted ? tx("Superadmin Access Required") : tx("Access Restricted")}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    {isRbacRestricted
                      ? tx("Access Control (RBAC) is restricted to superadmin accounts. Contact a superadmin if you need elevated permissions.")
                      : tx("Your role does not currently have permission to view this module. Contact a superadmin to update your access in Roles & Permissions.")}
                  </p>
                  {pathname !== "/admin" && canReadModule(session.role, session.permissions, "dashboard") ? (
                    <Link
                      href="/admin"
                      className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      {tx("Return to Dashboard")}
                    </Link>
                  ) : null}
                </div>
              ) : (
                <>
              {backHref ? (
                <div className="mb-5 print:hidden">
                  <Link
                    href={backHref}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 -ml-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <MaterialIcon name="arrow_back" className="text-[18px]" />
                    {tx("Back")}
                  </Link>
                </div>
              ) : null}
              
              {children}
                </>
              )}
            </main>
          </div>

          {/* Change Password Dialog */}
          {passwordOpen ? (
            <ChangePasswordDialog
              onClose={() => setPasswordOpen(false)}
              onChanged={finishPasswordChange}
            />
          ) : null}
        </div>
          </DropshippingBadgesProvider>
        </AdminChatAlertsProvider>
      </OrderAlertsProvider>
    </ConfirmDeleteProvider>
  );
}