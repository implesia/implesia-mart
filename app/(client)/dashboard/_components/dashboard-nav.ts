export type DashboardNavBadge = "notifications" | "cart" | "messages";

export type DashboardNavItem = {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
  badge?: DashboardNavBadge;
};

export type DashboardNavGroup = {
  title: string;
  items: readonly DashboardNavItem[];
};

export const DASHBOARD_NAV_GROUPS: readonly DashboardNavGroup[] = [
  {
    title: "Main",
    items: [
      { href: "/dashboard", label: "Overview", icon: "dashboard", exact: true },
      { href: "/dashboard/orders", label: "My orders", icon: "receipt_long" },
      {
        href: "/dashboard/tracking",
        label: "Order tracking",
        icon: "local_shipping",
      },
      {
        href: "/dashboard/purchases",
        label: "Purchase history",
        icon: "shopping_bag",
      },
    ],
  },
  {
    title: "Cart and alerts",
    items: [
      {
        href: "/dashboard/cart",
        label: "My cart",
        icon: "shopping_cart",
        badge: "cart",
      },
      {
        href: "/dashboard/messages",
        label: "Support Chat",
        icon: "support_agent",
        badge: "messages",
      },
      {
        href: "/dashboard/notifications",
        label: "Notifications",
        icon: "notifications",
        badge: "notifications",
      },
    ],
  },
  {
    title: "Account",
    items: [
      {
        href: "/dashboard/address",
        label: "Delivery address",
        icon: "location_on",
      },
      {
        href: "/dashboard/profile",
        label: "My profile",
        icon: "person",
      },
      {
        href: "/dashboard/settings",
        label: "Settings",
        icon: "settings",
      },
    ],
  },
];

export function isDashboardNavActive(
  pathname: string,
  item: DashboardNavItem,
): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function currentDashboardPage(pathname: string): {
  group: string;
  label: string;
  icon: string;
} {
  for (const group of DASHBOARD_NAV_GROUPS) {
    for (const item of group.items) {
      if (isDashboardNavActive(pathname, item)) {
        return { group: group.title, label: item.label, icon: item.icon };
      }
    }
  }
  return { group: "Main", label: "Overview", icon: "dashboard" };
}
