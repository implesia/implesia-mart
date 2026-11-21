import type { ModuleAccessLevel } from "@/lib/admin/staff-role";
import { MartApiError } from "@/lib/mart-api/products";

export type UserRoleValue = "superadmin" | "editor" | "viewer" | "customer" | (string & {});

export type AdminUser = {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  role: UserRoleValue;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export type AdminUserSummary = {
  totalUsers: number;
  staffCount: number;
  customerCount: number;
  activeCount: number;
};

export type AdminUserListResponse = {
  items: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  summary: AdminUserSummary;
};

export type ModuleDefinition = {
  key: string;
  label: string;
  description: string;
};

export type RoleModuleAccess = {
  moduleKey: string;
  module: string;
  access: ModuleAccessLevel | "self_only" | string;
  summary: string;
};

export type RoleDefinition = {
  role: string;
  label: string;
  category: string;
  adminAccess: boolean;
  isSystem: boolean;
  editable: boolean;
  userCount: number;
  description: string;
  permissions: RoleModuleAccess[];
};

export type RolesMatrixResponse = {
  roles: RoleDefinition[];
  modules: string[];
  moduleDefinitions: ModuleDefinition[];
};

export type RolePermissionUpdateItem = {
  role: string;
  moduleKey: string;
  accessLevel: ModuleAccessLevel;
};

export type RoleItem = {
  id: string;
  slug: string;
  label: string;
  description: string;
  category: string;
  adminAccess: boolean;
  isSystem: boolean;
  editable: boolean;
  userCount: number;
  createdAt: string;
  updatedAt: string;
};

export type RoleDeleteImpact = {
  slug: string;
  label: string;
  isSystem: boolean;
  canDelete: boolean;
  assignedUsersCount: number;
  reassignmentTargets: RoleItem[];
};

type ApiUserRow = {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  role: UserRoleValue;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
};

type ApiUserList = {
  items: ApiUserRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  summary: {
    total_users: number;
    staff_count: number;
    customer_count: number;
    active_count: number;
  };
};

type ApiRoleRow = {
  id: string;
  slug: string;
  label: string;
  description: string;
  category: string;
  admin_access: boolean;
  is_system: boolean;
  editable: boolean;
  user_count: number;
  created_at: string;
  updated_at: string;
};

type ApiRolesMatrix = {
  roles: Array<{
    role: string;
    label: string;
    category: string;
    admin_access: boolean;
    is_system?: boolean;
    editable: boolean;
    user_count?: number;
    description: string;
    permissions: Array<{
      module_key: string;
      module: string;
      access: string;
      summary: string;
    }>;
  }>;
  modules: string[];
  module_definitions?: ModuleDefinition[];
};

type ApiRoleDeleteImpact = {
  slug: string;
  label: string;
  is_system: boolean;
  can_delete: boolean;
  assigned_users_count: number;
  reassignment_targets: ApiRoleRow[];
};

function mapUser(row: ApiUserRow): AdminUser {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    fullName: row.full_name,
    role: row.role,
    isActive: row.is_active,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

function mapRole(row: ApiRoleRow): RoleItem {
  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    description: row.description,
    category: row.category,
    adminAccess: row.admin_access,
    isSystem: row.is_system,
    editable: row.editable,
    userCount: row.user_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRolesMatrix(body: ApiRolesMatrix): RolesMatrixResponse {
  return {
    modules: body.modules,
    moduleDefinitions: body.module_definitions ?? [],
    roles: body.roles.map((r) => ({
      role: r.role,
      label: r.label,
      category: r.category,
      adminAccess: r.admin_access,
      isSystem: Boolean(r.is_system),
      editable: Boolean(r.editable),
      userCount: Number(r.user_count ?? 0),
      description: r.description,
      permissions: r.permissions.map((p) => ({
        moduleKey: p.module_key,
        module: p.module,
        access: p.access,
        summary: p.summary,
      })),
    })),
  };
}

async function parseError(response: Response): Promise<MartApiError> {
  let message = `Request failed (${response.status})`;
  let code: string | null = null;
  try {
    const body = (await response.json()) as {
      error?: { message?: string; code?: string };
      detail?: string;
    };
    if (body.error?.message) message = body.error.message;
    else if (typeof body.detail === "string") message = body.detail;
    if (body.error?.code) code = body.error.code;
  } catch {
    /* ignore */
  }
  return new MartApiError(message, { code });
}

export async function fetchAdminUsers(params: {
  role?: string;
  isActive?: boolean | null;
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminUserListResponse> {
  const qs = new URLSearchParams();
  if (params.role && params.role !== "all") qs.set("role", params.role);
  if (params.isActive !== undefined && params.isActive !== null) {
    qs.set("is_active", String(params.isActive));
  }
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 20));

  const response = await fetch(`/api/proxy/api/v1/users?${qs.toString()}`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) throw await parseError(response);
  const body = (await response.json()) as ApiUserList;
  return {
    items: body.items.map(mapUser),
    total: body.total,
    page: body.page,
    pageSize: body.page_size,
    pages: body.pages,
    summary: {
      totalUsers: body.summary.total_users,
      staffCount: body.summary.staff_count,
      customerCount: body.summary.customer_count,
      activeCount: body.summary.active_count,
    },
  };
}

export async function createAdminUser(payload: {
  fullName: string;
  email: string;
  password: string;
  role: string;
  isActive: boolean;
}): Promise<AdminUser> {
  const response = await fetch("/api/proxy/api/v1/users", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: payload.fullName.trim(),
      email: payload.email.trim(),
      password: payload.password,
      role: payload.role,
      is_active: payload.isActive,
    }),
  });
  if (!response.ok) throw await parseError(response);
  return mapUser((await response.json()) as ApiUserRow);
}

export async function updateAdminUser(
  userId: string,
  payload: {
    fullName?: string;
    email?: string;
    role?: UserRoleValue;
    isActive?: boolean;
    password?: string;
  },
): Promise<AdminUser> {
  const body: Record<string, unknown> = {};
  if (payload.fullName !== undefined) body.full_name = payload.fullName.trim();
  if (payload.email !== undefined) body.email = payload.email.trim();
  if (payload.role !== undefined) body.role = payload.role;
  if (payload.isActive !== undefined) body.is_active = payload.isActive;
  if (payload.password !== undefined) body.password = payload.password;

  const response = await fetch(`/api/proxy/api/v1/users/${userId}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await parseError(response);
  return mapUser((await response.json()) as ApiUserRow);
}

export async function fetchRolesMatrix(): Promise<RolesMatrixResponse> {
  const response = await fetch("/api/proxy/api/v1/users/roles-matrix", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) throw await parseError(response);
  return mapRolesMatrix((await response.json()) as ApiRolesMatrix);
}

export async function updateRolesMatrix(
  updates: RolePermissionUpdateItem[],
): Promise<RolesMatrixResponse> {
  const response = await fetch("/api/proxy/api/v1/users/roles-matrix", {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      updates: updates.map((u) => ({
        role: u.role,
        module_key: u.moduleKey,
        access_level: u.accessLevel,
      })),
    }),
  });
  if (!response.ok) throw await parseError(response);
  return mapRolesMatrix((await response.json()) as ApiRolesMatrix);
}

export async function resetRolesMatrix(): Promise<RolesMatrixResponse> {
  const response = await fetch("/api/proxy/api/v1/users/roles-matrix/reset", {
    method: "POST",
    credentials: "same-origin",
  });
  if (!response.ok) throw await parseError(response);
  return mapRolesMatrix((await response.json()) as ApiRolesMatrix);
}

export async function fetchRoles(): Promise<RoleItem[]> {
  const response = await fetch("/api/proxy/api/v1/users/roles", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) throw await parseError(response);
  const rows = (await response.json()) as ApiRoleRow[];
  return rows.map(mapRole);
}

export async function createRole(payload: {
  label: string;
  slug?: string;
  description?: string;
  cloneFromRole?: string | null;
}): Promise<RoleItem> {
  const response = await fetch("/api/proxy/api/v1/users/roles", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      label: payload.label.trim(),
      ...(payload.slug?.trim() ? { slug: payload.slug.trim() } : {}),
      description: (payload.description ?? "").trim(),
      clone_from_role: payload.cloneFromRole || null,
    }),
  });
  if (!response.ok) throw await parseError(response);
  return mapRole((await response.json()) as ApiRoleRow);
}

export async function updateRole(
  slug: string,
  payload: { label?: string; description?: string },
): Promise<RoleItem> {
  const response = await fetch(
    `/api/proxy/api/v1/users/roles/${encodeURIComponent(slug)}`,
    {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(payload.label !== undefined ? { label: payload.label.trim() } : {}),
        ...(payload.description !== undefined
          ? { description: payload.description.trim() }
          : {}),
      }),
    },
  );
  if (!response.ok) throw await parseError(response);
  return mapRole((await response.json()) as ApiRoleRow);
}

export async function getRoleDeleteImpact(slug: string): Promise<RoleDeleteImpact> {
  const response = await fetch(
    `/api/proxy/api/v1/users/roles/${encodeURIComponent(slug)}/delete-impact`,
    {
      credentials: "same-origin",
      cache: "no-store",
    },
  );
  if (!response.ok) throw await parseError(response);
  const body = (await response.json()) as ApiRoleDeleteImpact;
  return {
    slug: body.slug,
    label: body.label,
    isSystem: body.is_system,
    canDelete: body.can_delete,
    assignedUsersCount: body.assigned_users_count,
    reassignmentTargets: body.reassignment_targets.map(mapRole),
  };
}

export async function deleteRole(
  slug: string,
  reassignToRole?: string | null,
): Promise<void> {
  const qs = reassignToRole
    ? `?reassign_to_role=${encodeURIComponent(reassignToRole)}`
    : "";
  const response = await fetch(
    `/api/proxy/api/v1/users/roles/${encodeURIComponent(slug)}${qs}`,
    {
      method: "DELETE",
      credentials: "same-origin",
    },
  );
  if (!response.ok) throw await parseError(response);
}
