export type DropshipperNavItem = {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
  badge?: "incomplete" | "plan";
};

export type DropshipperNavGroup = {
  id: string;
  label: string;
  icon: string;
  items: DropshipperNavItem[];
};

export const DROPSHIPPER_NAV_GROUPS: readonly DropshipperNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    icon: "dashboard",
    items: [{ href: "/dropshipper", label: "Dashboard", icon: "dashboard", exact: true }],
  },
  {
    id: "orders",
    label: "Order Management",
    icon: "receipt_long",
    items: [
      { href: "/dropshipper/orders", label: "All Orders", icon: "receipt_long", exact: true },
      {
        href: "/dropshipper/orders/new",
        label: "Create Offline Order",
        icon: "add_shopping_cart",
        exact: true,
      },
      {
        href: "/dropshipper/orders/incomplete",
        label: "Incomplete Orders",
        icon: "shopping_cart_checkout",
        exact: true,
        badge: "incomplete",
      },
    ],
  },
  {
    id: "products",
    label: "Product Management",
    icon: "inventory_2",
    items: [
      { href: "/dropshipper/catalog", label: "Implesia Catalog", icon: "inventory_2", exact: false },
      {
        href: "/dropshipper/products",
        label: "My Store Products",
        icon: "storefront",
        exact: true,
      },
      {
        href: "/dropshipper/products/new",
        label: "Add External Product",
        icon: "add_box",
        exact: true,
      },
    ],
  },
  {
    id: "cms",
    label: "Website CMS",
    icon: "web",
    items: [
      {
        href: "/dropshipper/storefront",
        label: "Templates & Theme",
        icon: "palette",
        exact: true,
      },
      {
        href: "/dropshipper/storefront/navigation",
        label: "Navbar & Footer",
        icon: "view_agenda",
        exact: true,
      },
      {
        href: "/dropshipper/storefront/sections",
        label: "Sections & Pages",
        icon: "article",
        exact: true,
      },
      {
        href: "/dropshipper/storefront/seo",
        label: "SEO & Tracking",
        icon: "query_stats",
        exact: true,
      },
    ],
  },
  {
    id: "finance",
    label: "Finance & Growth",
    icon: "account_balance_wallet",
    items: [
      {
        href: "/dropshipper/wallet",
        label: "Wallet & Payouts",
        icon: "account_balance_wallet",
        exact: false,
      },
      {
        href: "/dropshipper/analytics",
        label: "Profit & Ad-ROAS",
        icon: "monitoring",
        exact: false,
      },
      {
        href: "/dropshipper/billing",
        label: "Subscription & Plans",
        icon: "workspace_premium",
        exact: false,
        badge: "plan",
      },
    ],
  },
  {
    id: "support",
    label: "Support & Settings",
    icon: "tune",
    items: [
      { href: "/dropshipper/messages", label: "Support Chat", icon: "forum", exact: false },
      { href: "/dropshipper/settings", label: "Shop Settings", icon: "tune", exact: false },
      {
        href: "/dropshipper/notifications",
        label: "Notification Preferences",
        icon: "notifications_active",
        exact: false,
      },
    ],
  },
] as const;

export function isDropshipperNavActive(pathname: string, item: DropshipperNavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function currentDropshipperPageTitle(pathname: string): string {
  for (const group of DROPSHIPPER_NAV_GROUPS) {
    for (const item of group.items) {
      if (isDropshipperNavActive(pathname, item)) {
        return item.label;
      }
    }
  }
  return "Partner Portal";
}
