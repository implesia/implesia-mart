import type { AdminModuleKey, SystemStaffRole } from "@/lib/admin/staff-role";
import { HOME_CMS, PAGE_CMS, SITE_CMS, findCmsPage, type CmsPage } from "./cms";

export type AdminNavItem = {
  /** Optional unique key when a parent toggle shares an href with a child item. */
  id?: string;
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
  /** When true, clicking the label toggles children open/closed instead of navigating. */
  toggleOnly?: boolean;
  aliases?: string[];
  children?: AdminNavItem[];
  /** Live count shown next to the label. */
  badge?:
    | "inquiries"
    | "orders"
    | "communication"
    | "communication_customer"
    | "communication_seller"
    | "communication_dropshipper"
    | "dropshipping_total"
    | "dropshipping_partners"
    | "dropshipping_plans"
    | "dropshipping_payouts"
    | "dropshipping_topups";
  /** Minimum staff role required to display this item in the sidebar. */
  minRole?: SystemStaffRole;
  /** Dynamic RBAC module key controlling visibility. */
  module?: AdminModuleKey;
  /** If true, requires write permission on `module` (not just read). */
  requiresWrite?: boolean;
};

export type AdminNavGroup = {
  title: string;
  items: AdminNavItem[];
  minRole?: SystemStaffRole;
  module?: AdminModuleKey;
};

function cmsNavItem(page: CmsPage): AdminNavItem {
  return {
    href: page.href,
    label: page.label,
    icon: page.icon,
    exact: true,
    module: "cms",
    children: page.sections.map((section) => ({
      href: `${page.href}/${section.id}`,
      label: section.label,
      icon: section.icon,
      module: "cms",
      aliases: page.id === "home" && section.id === "hero" ? ["/admin/banners"] : undefined,
    })),
  };
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "Overview",
    module: "dashboard",
    items: [{ href: "/admin", label: "Dashboard", icon: "dashboard", exact: true, module: "dashboard" }],
  },
  {
    title: "Reports & Analytics",
    module: "reports",
    items: [
      {
        href: "/admin/reports",
        label: "Reports & Analytics",
        icon: "analytics",
        exact: true,
        module: "reports",
        children: [
          { href: "/admin/reports", label: "Overview", icon: "monitoring", exact: true, module: "reports" },
          {
            href: "/admin/reports/profit-loss",
            label: "Profit & Loss",
            icon: "account_balance_wallet",
            exact: true,
            module: "reports",
          },
          {
            href: "/admin/reports/products",
            label: "Product Analytics",
            icon: "insights",
            exact: true,
            module: "reports",
          },
          {
            href: "/admin/reports/sales",
            label: "Sales & Channels",
            icon: "bar_chart",
            exact: true,
            module: "reports",
          },
          {
            href: "/admin/reports/inventory",
            label: "Inventory & Valuation",
            icon: "warehouse",
            exact: true,
            module: "reports",
          },
          {
            href: "/admin/reports/suppliers",
            label: "Suppliers Report",
            icon: "handshake",
            exact: true,
            module: "reports",
          },
          {
            href: "/admin/reports/delivery-coupons",
            label: "Delivery & Coupons",
            icon: "local_shipping",
            exact: true,
            module: "reports",
          },
        ],
      },
    ],
  },
  {
    title: "Order Management",
    module: "orders",
    items: [
      {
        href: "/admin/orders",
        label: "Order Management",
        icon: "receipt_long",
        exact: true,
        badge: "orders",
        module: "orders",
        children: [
          { href: "/admin/orders", label: "Overview", icon: "dashboard", exact: true, module: "orders" },
          {
            href: "/admin/orders/new",
            label: "Create Offline Order",
            icon: "add_shopping_cart",
            exact: true,
            module: "orders",
            requiresWrite: true,
          },
          { href: "/admin/orders/list", label: "Order List", icon: "list_alt", exact: true, module: "orders" },
          {
            href: "/admin/orders/ready-to-pack",
            label: "Ready to Pack",
            icon: "package_2",
            exact: true,
            module: "orders",
          },
          {
            href: "/admin/orders/customer-report",
            label: "Customer Report",
            icon: "person_search",
            exact: true,
            module: "orders",
          },
          {
            href: "/admin/orders/courier",
            label: "Courier Hub",
            icon: "local_shipping",
            exact: true,
            module: "orders",
          },
          {
            href: "/admin/orders/returns",
            label: "Returns Queue",
            icon: "assignment_return",
            exact: true,
            module: "orders",
          },
        ],
      },
    ],
  },
  {
    title: "Dropshipper",
    module: "dropshipping",
    items: [
      {
        href: "/admin/dropshipping",
        label: "Overview",
        icon: "dashboard",
        exact: true,
        badge: "dropshipping_total",
        module: "dropshipping",
      },
      {
        id: "dropshipper-partners",
        href: "/admin/dropshipping/partners",
        label: "Partners",
        icon: "groups",
        exact: false,
        module: "dropshipping",
        children: [
          {
            href: "/admin/dropshipping/partners",
            label: "All Partners",
            icon: "storefront",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/partners?status=pending",
            label: "Applications & KYC",
            icon: "verified_user",
            exact: true,
            badge: "dropshipping_partners",
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/partners?status=suspended",
            label: "Suspended / On Hold",
            icon: "block",
            exact: true,
            module: "dropshipping",
          },
        ],
      },
      {
        id: "dropshipper-subscriptions",
        href: "/admin/dropshipping/subscriptions",
        label: "Subscriptions",
        icon: "workspace_premium",
        exact: false,
        module: "dropshipping",
        children: [
          {
            href: "/admin/dropshipping/subscriptions",
            label: "Overview & Directory",
            icon: "monitoring",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/subscriptions?expiring=7",
            label: "Active & Expiring",
            icon: "event_upcoming",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/plans?tab=payments",
            label: "Plan Payments Queue",
            icon: "receipt_long",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/plans",
            label: "Plans & Pricing",
            icon: "sell",
            exact: true,
            badge: "dropshipping_plans",
            module: "dropshipping",
          },
        ],
      },
      {
        id: "dropshipper-orders",
        href: "/admin/orders/list?channel=dropship",
        label: "Dropship Orders",
        icon: "local_shipping",
        toggleOnly: true,
        module: "dropshipping",
        children: [
          {
            href: "/admin/orders/list?channel=dropship&partner_status=pending_partner",
            label: "Awaiting Partner",
            icon: "hourglass_top",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/orders/list?channel=dropship&partner_status=sent_to_implesia",
            label: "Sent to Implesia",
            icon: "package_2",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/orders/list?channel=dropship&status=returned",
            label: "Returns & RTO",
            icon: "assignment_return",
            exact: true,
            module: "dropshipping",
          },
        ],
      },
      {
        id: "dropshipper-money",
        href: "/admin/dropshipping/payouts",
        label: "Money & Wallets",
        icon: "account_balance_wallet",
        toggleOnly: true,
        module: "dropshipping",
        children: [
          {
            href: "/admin/dropshipping/payouts",
            label: "Payout Requests",
            icon: "payments",
            exact: true,
            badge: "dropshipping_payouts",
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/topups",
            label: "Wallet Top-Ups",
            icon: "add_card",
            exact: true,
            badge: "dropshipping_topups",
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/scheduler",
            label: "Scheduler & Expiry",
            icon: "schedule",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/wallet-adjustments",
            label: "Wallet Adjustments",
            icon: "tune",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/inventory",
            label: "Inventory & Demand",
            icon: "inventory_2",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/activity?event_type=payout_account_changed",
            label: "Payout Account Changes",
            icon: "manage_accounts",
            exact: true,
            module: "dropshipping",
          },
        ],
      },
      {
        id: "dropshipper-reports",
        href: "/admin/dropshipping/reports/performance",
        label: "Dropship Reports",
        icon: "analytics",
        toggleOnly: true,
        module: "dropshipping",
        children: [
          {
            href: "/admin/dropshipping/reports/inventory-demand",
            label: "Inventory & Demand",
            icon: "inventory_2",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/reports/performance",
            label: "Partner Performance",
            icon: "leaderboard",
            exact: true,
            module: "dropshipping",
          },
          {
            href: "/admin/dropshipping/subscriptions#revenue",
            label: "Subscription Revenue",
            icon: "bar_chart",
            exact: true,
            module: "dropshipping",
          },
        ],
      },
      {
        href: "/admin/dropshipping/activity",
        label: "Activity Log",
        icon: "history",
        exact: true,
        module: "dropshipping",
      },
      {
        href: "/admin/dropshipping/settings",
        label: "Dropship Settings",
        icon: "settings",
        exact: true,
        module: "dropshipping",
      },
    ],
  },
  {
    title: "Product Management",
    module: "products",
    items: [
      {
        href: "/admin/products",
        label: "Product Management",
        icon: "inventory_2",
        exact: true,
        module: "products",
        children: [
          { href: "/admin/products", label: "Product List", icon: "view_list", exact: true, module: "products" },
          {
            href: "/admin/products/new",
            label: "Add Product",
            icon: "add_box",
            exact: true,
            module: "products",
            requiresWrite: true,
          },
          { href: "/admin/badges", label: "Badges", icon: "sell", module: "products" },
        ],
      },
    ],
  },
  {
    title: "Inventory Management",
    module: "inventory",
    items: [
      {
        href: "/admin/inventory/suppliers",
        label: "Inventory Management",
        icon: "warehouse",
        exact: true,
        module: "inventory",
        children: [
          { href: "/admin/inventory/suppliers", label: "Suppliers", icon: "handshake", exact: true, module: "inventory" },
          {
            href: "/admin/inventory/purchases",
            label: "Purchases",
            icon: "request_quote",
            exact: true,
            module: "inventory",
          },
          {
            href: "/admin/inventory/purchases/new",
            label: "New Purchase",
            icon: "add_circle",
            exact: true,
            module: "inventory",
            requiresWrite: true,
          },
          { href: "/admin/inventory/stock", label: "Stock History", icon: "history", exact: true, module: "inventory" },
        ],
      },
    ],
  },
  {
    title: "Engagement",
    items: [
      {
        href: "/admin/reviews",
        label: "Review Management",
        icon: "reviews",
        exact: true,
        module: "reviews",
        children: [
          { href: "/admin/reviews", label: "Overview", icon: "monitoring", exact: true, module: "reviews" },
          { href: "/admin/reviews/list", label: "All Reviews", icon: "rate_review", exact: true, module: "reviews" },
          { href: "/admin/reviews/products", label: "By Product", icon: "inventory_2", exact: true, module: "reviews" },
        ],
      },
      {
        id: "communication-management",
        href: "/admin/communication",
        label: "Communication Management",
        icon: "chat",
        exact: true,
        badge: "communication",
        module: "communication",
        children: [
          {
            href: "/admin/communication",
            label: "All Inbox",
            icon: "inbox",
            exact: true,
            module: "communication",
          },
          {
            href: "/admin/communication/customers",
            label: "Customer Chats",
            icon: "support_agent",
            exact: true,
            badge: "communication_customer",
            module: "communication",
          },
          {
            href: "/admin/communication/sellers",
            label: "Seller Chats",
            icon: "storefront",
            exact: true,
            badge: "communication_seller",
            module: "communication",
          },
          {
            href: "/admin/communication/dropshippers",
            label: "Dropshipper Chats",
            icon: "local_shipping",
            exact: true,
            badge: "communication_dropshipper",
            module: "communication",
          },
        ],
      },
      { href: "/admin/inquiries", label: "Inquiries", icon: "forum", badge: "inquiries", module: "inquiries" },
      { href: "/admin/cart", label: "Cart Management", icon: "shopping_cart", module: "cart" },
    ],
  },
  {
    title: "Storefront & Marketing",
    items: [
      { href: "/admin/coupons", label: "Coupons", icon: "confirmation_number", module: "coupons_pricing" },
      { href: "/admin/pricing", label: "Discounts", icon: "percent_discount", module: "coupons_pricing" },
      { href: "/admin/delivery", label: "Delivery Charges", icon: "local_shipping", module: "coupons_pricing" },
      {
        id: "website-cms",
        href: "/admin/home",
        label: "Website CMS",
        icon: "web",
        exact: true,
        toggleOnly: true,
        module: "cms",
        children: [
          cmsNavItem(HOME_CMS),
          ...PAGE_CMS.map(cmsNavItem),
          ...SITE_CMS.map(cmsNavItem),
        ],
      },
    ],
  },
  {
    title: "Access Control (RBAC)",
    minRole: "superadmin",
    module: "rbac",
    items: [
      {
        href: "/admin/rbac/users",
        label: "Access Control (RBAC)",
        icon: "admin_panel_settings",
        exact: true,
        minRole: "superadmin",
        module: "rbac",
        children: [
          {
            href: "/admin/rbac/users",
            label: "User Accounts",
            icon: "manage_accounts",
            exact: true,
            minRole: "superadmin",
            module: "rbac",
          },
          {
            href: "/admin/rbac/roles",
            label: "Roles & Permissions",
            icon: "verified_user",
            exact: true,
            minRole: "superadmin",
            module: "rbac",
          },
        ],
      },
    ],
  },
];

function toSearchParams(
  search?: URLSearchParams | string | null,
): URLSearchParams | null {
  if (!search) return null;
  if (typeof search === "string") {
    const cleaned = search.startsWith("?") ? search.slice(1) : search;
    return new URLSearchParams(cleaned);
  }
  return search;
}

function splitHref(href: string): { path: string; query: string } {
  const idx = href.indexOf("?");
  if (idx === -1) return { path: href, query: "" };
  return { path: href.slice(0, idx), query: href.slice(idx + 1) };
}

function pathMatches(pathname: string, hrefPath: string, exact?: boolean) {
  if (exact || hrefPath === "/admin") return pathname === hrefPath;
  return pathname === hrefPath || pathname.startsWith(`${hrefPath}/`);
}

function hrefMatches(
  pathname: string,
  href: string,
  exact?: boolean,
  searchParams?: URLSearchParams | null,
): boolean {
  const { path: hrefPath, query: hrefQuery } = splitHref(href);
  if (!pathMatches(pathname, hrefPath, exact)) return false;
  if (!hrefQuery) return true;
  if (!searchParams) return false;
  const required = new URLSearchParams(hrefQuery);
  for (const [key, value] of required.entries()) {
    if (searchParams.get(key) !== value) return false;
  }
  return true;
}

export function isAdminNavActive(
  pathname: string,
  item: AdminNavItem,
  search?: URLSearchParams | string | null,
  siblings?: AdminNavItem[],
): boolean {
  const params = toSearchParams(search);
  const { path: itemPath, query: itemQuery } = splitHref(item.href);

  // If this item has no query string, yield to any sibling with a query string
  // on the same path that explicitly matches the current URL search params.
  if (!itemQuery && siblings?.length && params) {
    const specificSiblingMatches = siblings.some((sibling) => {
      if (sibling === item) return false;
      const sib = splitHref(sibling.href);
      if (!sib.query || sib.path !== itemPath) return false;
      return hrefMatches(pathname, sibling.href, sibling.exact, params);
    });
    if (specificSiblingMatches) return false;
  }

  if (hrefMatches(pathname, item.href, item.exact, params)) return true;
  return (item.aliases ?? []).some((alias) => hrefMatches(pathname, alias, undefined, params));
}

export function isAdminBranchActive(
  pathname: string,
  item: AdminNavItem,
  search?: URLSearchParams | string | null,
): boolean {
  const children = item.children ?? [];
  if (!item.toggleOnly && isAdminNavActive(pathname, item, search)) return true;
  if (children.some((child) => isAdminBranchActive(pathname, child, search))) return true;
  if (item.href === "/admin/inventory/suppliers" && pathname.startsWith("/admin/inventory/")) {
    return true;
  }
  if (item.href === "/admin/rbac/users" && pathname.startsWith("/admin/rbac/")) {
    return true;
  }
  const { path: itemPath } = splitHref(item.href);
  return !item.toggleOnly && Boolean(children.length) && pathname.startsWith(`${itemPath}/`);
}

export function currentAdminPage(pathname: string) {
  const cms = matchCmsLabel(pathname);
  if (cms) return cms;

  if (pathname === "/admin/reports" || pathname.startsWith("/admin/reports/")) {
    const pages: Record<string, string> = {
      "/admin/reports": "Overview",
      "/admin/reports/profit-loss": "Profit & Loss",
      "/admin/reports/products": "Product Analytics",
      "/admin/reports/sales": "Sales & Channels",
      "/admin/reports/inventory": "Inventory & Valuation",
      "/admin/reports/suppliers": "Suppliers Report",
      "/admin/reports/delivery-coupons": "Delivery & Coupons",
    };
    return { group: "Reports & Analytics", label: pages[pathname] ?? "Reports" };
  }

  if (pathname.startsWith("/admin/orders/")) {
    const pages: Record<string, string> = {
      "/admin/orders/list": "Order List",
      "/admin/orders/new": "Create Offline Order",
      "/admin/orders/ready-to-pack": "Ready to Pack",
      "/admin/orders/customer-report": "Customer Report",
      "/admin/orders/courier": "Courier Hub",
      "/admin/orders/returns": "Returns Queue",
      "/admin/orders/print": "Print",
    };
    return { group: "Order Management", label: pages[pathname] ?? "Order details" };
  }
  if (pathname === "/admin/products/new") {
    return { group: "Product Management", label: "Add Product" };
  }
  if (/^\/admin\/products\/[^/]+\/view$/.test(pathname)) {
    return { group: "Product Management", label: "Product details" };
  }
  if (pathname.startsWith("/admin/products/")) {
    return { group: "Product Management", label: "Edit product" };
  }
  if (pathname === "/admin/coupons/new") {
    return { group: "Storefront & Marketing", label: "New coupon" };
  }
  if (pathname.startsWith("/admin/coupons/")) {
    return { group: "Storefront & Marketing", label: "Edit coupon" };
  }
  if (pathname === "/admin/inventory/purchases/new") {
    return { group: "Inventory Management", label: "New Purchase" };
  }
  if (pathname.startsWith("/admin/inventory/purchases/")) {
    return { group: "Inventory Management", label: "Purchase details" };
  }
  if (pathname === "/admin/communication" || pathname.startsWith("/admin/communication/")) {
    const pages: Record<string, string> = {
      "/admin/communication": "All Inbox",
      "/admin/communication/customers": "Customer Chats",
      "/admin/communication/sellers": "Seller Chats",
      "/admin/communication/dropshippers": "Dropshipper Chats",
    };
    return {
      group: "Communication Management",
      label: pages[pathname] ?? "Communication",
    };
  }
  if (pathname === "/admin/reviews" || pathname.startsWith("/admin/reviews/")) {
    const pages: Record<string, string> = {
      "/admin/reviews": "Overview",
      "/admin/reviews/list": "All Reviews",
      "/admin/reviews/products": "By Product",
    };
    return {
      group: "Review Management",
      label: pages[pathname] ?? "Product Reviews",
    };
  }
  if (pathname.startsWith("/admin/rbac/")) {
    const pages: Record<string, string> = {
      "/admin/rbac/users": "User Accounts",
      "/admin/rbac/roles": "Roles & Permissions",
    };
    return { group: "Access Control (RBAC)", label: pages[pathname] ?? "Access Control" };
  }
  if (pathname.startsWith("/admin/banners/")) {
    return { group: "Home", label: "Hero slide" };
  }

  const matches = ADMIN_NAV.flatMap((group) =>
    group.items.flatMap((item) => [
      { ...item, group: group.title },
      ...(item.children ?? []).map((child) => ({ ...child, group: item.label })),
    ]),
  )
    .filter((item) => isAdminNavActive(pathname, item))
    .sort((a, b) => b.href.length - a.href.length);

  const hit = matches[0];
  if (hit) return { group: hit.group, label: hit.label };

  return { group: "Overview", label: "Admin" };
}

function matchCmsLabel(pathname: string) {
  const home = pathname.match(/^\/admin\/home\/([^/]+)(?:\/([^/]+))?$/);
  if (home) {
    const section = findCmsPage("home")?.sections.find((item) => item.id === home[1]);
    if (home[2] && home[1] === "hero") {
      return { group: "Home", label: "Hero slide" };
    }
    if (section) return { group: "Home", label: section.label };
    return { group: "Home", label: "Home" };
  }
  if (pathname === "/admin/home") {
    return { group: "Home", label: "Sections" };
  }

  const page = pathname.match(/^\/admin\/pages\/([^/]+)(?:\/([^/]+))?$/);
  if (page) {
    const record = findCmsPage(page[1]);
    if (!record) return { group: "Pages", label: "Page" };
    if (page[2]) {
      const section = record.sections.find((item) => item.id === page[2]);
      return { group: record.label, label: section?.label ?? record.label };
    }
    return { group: record.label, label: "Sections" };
  }

  const site = pathname.match(/^\/admin\/site\/([^/]+)(?:\/([^/]+))?$/);
  if (site) {
    const record = findCmsPage(site[1]);
    if (!record) return { group: "Site", label: "Site" };
    if (site[2]) {
      const section = record.sections.find((item) => item.id === site[2]);
      return { group: record.label, label: section?.label ?? record.label };
    }
    if (record.sections.length === 0) return { group: "Site", label: record.label };
    return { group: record.label, label: "Sections" };
  }

  return null;
}

function navHrefs() {
  return ADMIN_NAV.flatMap((group) =>
    group.items.flatMap((item) => [
      item.href,
      ...(item.aliases ?? []),
      ...(item.children ?? []).flatMap((child) => [child.href, ...(child.aliases ?? [])]),
    ]),
  );
}

export function adminBackHref(pathname: string) {
  const hrefs = navHrefs();
  if (hrefs.includes(pathname)) return null;
  const parent = hrefs
    .filter((href) => pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
  return parent ?? null;
}

export function isWideAdminPath(pathname: string) {
  if (pathname === "/admin") return true;
  if (
    pathname === "/admin/reports" ||
    pathname.startsWith("/admin/reports/") ||
    pathname === "/admin/orders" ||
    pathname.startsWith("/admin/orders/") ||
    pathname === "/admin/products" ||
    pathname.startsWith("/admin/products/") ||
    pathname === "/admin/cart" ||
    pathname === "/admin/delivery" ||
    pathname === "/admin/pricing" ||
    pathname === "/admin/coupons" ||
    pathname.startsWith("/admin/coupons/") ||
    pathname === "/admin/badges" ||
    pathname.startsWith("/admin/inventory") ||
    pathname.startsWith("/admin/rbac") ||
    pathname === "/admin/reviews" ||
    pathname.startsWith("/admin/reviews/") ||
    pathname === "/admin/communication" ||
    pathname.startsWith("/admin/communication/") ||
    pathname === "/admin/dropshipping" ||
    pathname.startsWith("/admin/dropshipping/")
  ) {
    return true;
  }
  if (pathname === "/admin/home" || pathname.startsWith("/admin/home/")) return true;
  if (/^\/admin\/pages\/[^/]+$/.test(pathname)) return true;
  if (/^\/admin\/pages\/[^/]+\/[^/]+$/.test(pathname)) return true;
  if (/^\/admin\/site\/[^/]+$/.test(pathname)) return true;
  if (/^\/admin\/site\/[^/]+\/[^/]+$/.test(pathname)) return true;
  return false;
}
