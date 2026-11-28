/**
 * Staff roles and dynamic module-level permissions from `GET /api/v1/auth/me`.
 */

export const STAFF_ROLES = ["viewer", "editor", "superadmin"] as const;

export type SystemStaffRole = (typeof STAFF_ROLES)[number];

/** Any staff role slug (system or custom with admin_access=true). */
export type StaffRole = SystemStaffRole | (string & {});

export const MODULE_ACCESS_LEVELS = [
  "none",
  "read_only",
  "read_write",
  "full",
] as const;

export type ModuleAccessLevel = (typeof MODULE_ACCESS_LEVELS)[number];

export type AdminModuleKey =
  | "dashboard"
  | "reports"
  | "orders"
  | "products"
  | "inventory"
  | "reviews"
  | "inquiries"
  | "communication"
  | "cart"
  | "coupons_pricing"
  | "dropshipping"
  | "cms"
  | "rbac"
  | "audit_deletes";

export type ModulePermissionsMap = Record<string, ModuleAccessLevel>;

const STAFF_ROLE_RANK: Record<SystemStaffRole, number> = {
  viewer: 0,
  editor: 1,
  superadmin: 2,
};

const ACCESS_RANK: Record<ModuleAccessLevel, number> = {
  none: 0,
  read_only: 1,
  read_write: 2,
  full: 3,
};

const FALLBACK_EDITOR_PERMS: Record<AdminModuleKey, ModuleAccessLevel> = {
  dashboard: "read_only",
  reports: "read_only",
  orders: "read_write",
  products: "read_write",
  inventory: "read_write",
  reviews: "read_write",
  inquiries: "read_write",
  communication: "read_write",
  cart: "read_only",
  coupons_pricing: "read_write",
  dropshipping: "read_write",
  cms: "read_write",
  rbac: "none",
  audit_deletes: "none",
};

const FALLBACK_VIEWER_PERMS: Record<AdminModuleKey, ModuleAccessLevel> = {
  dashboard: "read_only",
  reports: "read_only",
  orders: "read_only",
  products: "read_only",
  inventory: "read_only",
  reviews: "read_only",
  inquiries: "read_only",
  communication: "read_only",
  cart: "read_only",
  coupons_pricing: "read_only",
  dropshipping: "read_only",
  cms: "read_only",
  rbac: "none",
  audit_deletes: "none",
};

export function isStaffRole(value: unknown): value is StaffRole {
  if (typeof value !== "string") return false;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length > 0 && trimmed !== "customer";
}

export function isModuleAccessLevel(value: unknown): value is ModuleAccessLevel {
  return (
    value === "none" ||
    value === "read_only" ||
    value === "read_write" ||
    value === "full"
  );
}

export function parsePermissionsMap(raw: unknown): ModulePermissionsMap {
  if (!raw || typeof raw !== "object") return {};
  const result: ModulePermissionsMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (isModuleAccessLevel(val)) {
      result[key] = val;
    }
  }
  return result;
}

export function resolveModuleAccess(
  role: string | null | undefined,
  permissions: ModulePermissionsMap | null | undefined,
  moduleKey: AdminModuleKey | string,
): ModuleAccessLevel {
  if (role === "superadmin") return "full";
  if (!isStaffRole(role)) return "none";
  if (permissions && isModuleAccessLevel(permissions[moduleKey])) {
    return permissions[moduleKey];
  }
  if (role === "editor") {
    return FALLBACK_EDITOR_PERMS[moduleKey as AdminModuleKey] ?? "none";
  }
  if (role === "viewer") {
    return FALLBACK_VIEWER_PERMS[moduleKey as AdminModuleKey] ?? "none";
  }
  return "none";
}

export function canReadModule(
  role: string | null | undefined,
  permissions: ModulePermissionsMap | null | undefined,
  moduleKey: AdminModuleKey | string,
): boolean {
  return ACCESS_RANK[resolveModuleAccess(role, permissions, moduleKey)] >= 1;
}

export function canWriteModule(
  role: string | null | undefined,
  permissions: ModulePermissionsMap | null | undefined,
  moduleKey: AdminModuleKey | string,
): boolean {
  return ACCESS_RANK[resolveModuleAccess(role, permissions, moduleKey)] >= 2;
}

export function canFullModule(
  role: string | null | undefined,
  permissions: ModulePermissionsMap | null | undefined,
  moduleKey: AdminModuleKey | string,
): boolean {
  return ACCESS_RANK[resolveModuleAccess(role, permissions, moduleKey)] >= 3;
}

export function moduleForAdminPath(pathname: string): AdminModuleKey | null {
  if (pathname === "/admin") return "dashboard";
  if (pathname.startsWith("/admin/reports")) return "reports";
  if (pathname.startsWith("/admin/orders")) return "orders";
  if (pathname.startsWith("/admin/products") || pathname.startsWith("/admin/badges")) {
    return "products";
  }
  if (pathname.startsWith("/admin/inventory")) return "inventory";
  if (pathname.startsWith("/admin/reviews")) return "reviews";
  if (pathname.startsWith("/admin/inquiries")) return "inquiries";
  if (pathname.startsWith("/admin/communication")) return "communication";
  if (pathname.startsWith("/admin/cart")) return "cart";
  if (
    pathname.startsWith("/admin/coupons") ||
    pathname.startsWith("/admin/pricing") ||
    pathname.startsWith("/admin/delivery")
  ) {
    return "coupons_pricing";
  }
  if (
    pathname.startsWith("/admin/home") ||
    pathname.startsWith("/admin/banners") ||
    pathname.startsWith("/admin/pages") ||
    pathname.startsWith("/admin/site")
  ) {
    return "cms";
  }
  if (pathname.startsWith("/admin/rbac")) return "rbac";
  return null;
}

export function hasMinRole(
  role: string | null | undefined,
  minimum: SystemStaffRole,
): boolean {
  if (!isStaffRole(role)) return false;
  if (minimum === "viewer") return true;
  if (minimum === "superadmin") return role === "superadmin";
  return role === "editor" || role === "superadmin";
}

/** True for editor or superadmin (roles allowed to perform admin writes). */
export function canWriteAdmin(role: string | null | undefined): boolean {
  return hasMinRole(role, "editor");
}

/** True unless the signed-in staff member is a viewer. */
export function canWriteInventory(role: string | null | undefined) {
  return role !== "viewer";
}

/** True only for superadmin (the only role permitted to delete orders, badges, or suppliers). */
export function isSuperadmin(role: string | null | undefined) {
  return role === "superadmin";
}
