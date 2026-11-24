"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { InventoryDialog } from "@/app/admin/inventory/_components/inventory-dialog";
import { InventoryPager } from "@/app/admin/inventory/_components/pager";
import {
  AdminEmpty,
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  adminButtonClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminNotify } from "@/app/admin/_components/confirm-delete";
import {
  BulkSelectionBar,
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "@/app/admin/_components/table-selection";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { MartApiError } from "@/lib/mart-api/products";
import {
  createAdminUser,
  fetchAdminUsers,
  fetchRoles,
  updateAdminUser,
  type AdminUser,
  type AdminUserSummary,
  type RoleItem,
  type UserRoleValue,
} from "@/lib/mart-api/users";
import { readSession } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

const DEFAULT_ROLE_OPTIONS: Array<{ value: string; label: string; adminAccess: boolean }> = [
  { value: "superadmin", label: "Superadmin", adminAccess: true },
  { value: "editor", label: "Editor", adminAccess: true },
  { value: "viewer", label: "Viewer", adminAccess: true },
  { value: "customer", label: "Customer", adminAccess: false },
];

const SYSTEM_ROLE_BADGE: Record<string, string> = {
  superadmin: "border-purple-200 bg-purple-50 text-purple-700",
  editor: "border-indigo-200 bg-indigo-50 text-indigo-700",
  viewer: "border-amber-200 bg-amber-50 text-amber-800",
  customer: "border-slate-200 bg-slate-100 text-slate-700",
};

function roleBadgeClass(role: string): string {
  return SYSTEM_ROLE_BADGE[role] ?? "border-teal-200 bg-teal-50 text-teal-800";
}

function fallbackRoleLabel(slug: string): string {
  return slug
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function subscribeSession(onStoreChange: () => void) {
  window.addEventListener("implesia-admin-session", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener("implesia-admin-session", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export default function RbacUsersPage() {
  const notify = useAdminNotify();
  const currentEmail = useSyncExternalStore(
    subscribeSession,
    () => readSession()?.email?.toLowerCase() ?? "",
    () => "",
  );

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [summary, setSummary] = useState<AdminUserSummary>({
    totalUsers: 0,
    staffCount: 0,
    customerCount: 0,
    activeCount: 0,
  });
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Role change confirmation modal state
  const [roleConfirm, setRoleConfirm] = useState<{
    user: AdminUser;
    nextRole: UserRoleValue;
  } | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Create Staff User modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "editor",
    isActive: true,
  });
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchRoles()
      .then((list) => {
        if (!cancelled) setRoles(list);
      })
      .catch(() => {
        /* Fallback to built-in system options if roles endpoint fails */
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const roleOptions = useMemo(() => {
    if (roles.length > 0) {
      return roles.map((r) => ({
        value: r.slug,
        label: r.label,
        adminAccess: r.adminAccess,
        isSystem: r.isSystem,
      }));
    }
    return DEFAULT_ROLE_OPTIONS.map((r) => ({ ...r, isSystem: true }));
  }, [roles]);

  const staffRoleOptions = useMemo(
    () => roleOptions.filter((r) => r.adminAccess),
    [roleOptions],
  );

  const roleLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of roleOptions) {
      map[r.value] = r.label;
    }
    return map;
  }, [roleOptions]);

  function getRoleLabel(slug: string) {
    return roleLabelMap[slug] ?? fallbackRoleLabel(slug);
  }

  useEffect(() => {
    let cancelled = false;
    void fetchAdminUsers({
      role: roleFilter,
      isActive: statusFilter === "all" ? null : statusFilter === "active",
      q: appliedSearch,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return;
        setUsers(data.items);
        setTotal(data.total);
        setPages(data.pages);
        setSummary(data.summary);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof MartApiError
            ? err.message
            : "Could not load user accounts.",
        );
        setUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedSearch, page, roleFilter, statusFilter, reloadTick]);

  const rowIds = useMemo(() => (users ?? []).map((u) => u.id), [users]);
  const selection = useTableSelection(rowIds);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  async function confirmRoleChange() {
    if (!roleConfirm) return;
    const { user, nextRole } = roleConfirm;
    setBusyUserId(user.id);
    try {
      const updated = await updateAdminUser(user.id, { role: nextRole });
      setUsers((prev) =>
        prev ? prev.map((u) => (u.id === updated.id ? updated : u)) : prev,
      );
      setRoleConfirm(null);
      setReloadTick((t) => t + 1);
      notify(`${updated.fullName} updated to ${getRoleLabel(updated.role)}.`, "ok");
    } catch (err) {
      notify(
        err instanceof MartApiError ? err.message : "Could not update role.",
        "error",
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function toggleActiveStatus(user: AdminUser) {
    setBusyUserId(user.id);
    try {
      const updated = await updateAdminUser(user.id, {
        isActive: !user.isActive,
      });
      setUsers((prev) =>
        prev ? prev.map((u) => (u.id === updated.id ? updated : u)) : prev,
      );
      setReloadTick((t) => t + 1);
      notify(
        updated.isActive
          ? `${updated.fullName} activated.`
          : `${updated.fullName} deactivated and sessions revoked.`,
        "ok",
      );
    } catch (err) {
      notify(
        err instanceof MartApiError
          ? err.message
          : "Could not change account status.",
        "error",
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setCreateError("");
    if (!createDraft.fullName.trim()) {
      setCreateError("Enter the staff member's full name.");
      return;
    }
    if (!createDraft.email.trim()) {
      setCreateError("Enter a valid email address.");
      return;
    }
    if (createDraft.password.length < 12) {
      setCreateError("Password must be at least 12 characters.");
      return;
    }
    setCreating(true);
    try {
      const created = await createAdminUser(createDraft);
      setCreateOpen(false);
      setCreateDraft({
        fullName: "",
        email: "",
        password: "",
        role: "editor",
        isActive: true,
      });
      setReloadTick((t) => t + 1);
      notify(
        `Created ${getRoleLabel(created.role)} account for ${created.fullName}.`,
        "ok",
      );
    } catch (err) {
      setCreateError(
        err instanceof MartApiError ? err.message : "Could not create user.",
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="User Accounts"
        description="Manage staff roles, custom RBAC roles, customer accounts, and active access across Implesia Mart."
        action={
          <button
            type="button"
            onClick={() => {
              setCreateError("");
              setCreateOpen(true);
            }}
            className={adminButtonClass.primary}
          >
            <MaterialIcon name="person_add" className="text-[18px]" />
            Create Staff User
          </button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Total Users",
            value: summary.totalUsers,
            icon: "group",
            accent: "bg-slate-100 text-slate-700",
          },
          {
            label: "Staff Accounts",
            value: summary.staffCount,
            icon: "admin_panel_settings",
            accent: "bg-indigo-50 text-indigo-700",
          },
          {
            label: "Customers",
            value: summary.customerCount,
            icon: "shopping_bag",
            accent: "bg-teal-50 text-teal-700",
          },
          {
            label: "Active Accounts",
            value: summary.activeCount,
            icon: "check_circle",
            accent: "bg-emerald-50 text-emerald-700",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {kpi.value}
              </p>
            </div>
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl",
                kpi.accent,
              )}
            >
              <MaterialIcon name={kpi.icon} className="text-[20px]" />
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "staff", label: "Staff" },
                { id: "customer", label: "Customers" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setRoleFilter(tab.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  roleFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by specific role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">Role: All</option>
            <option value="staff">All Staff Roles</option>
            {roleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
                {!opt.isSystem ? " (Custom)" : ""}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">Status: All</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-72">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[18px] text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button type="submit" className={adminButtonClass.secondary}>
            Search
          </button>
        </form>
      </div>

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {users === null ? (
          <div className="p-8">
            <AdminLoading />
          </div>
        ) : users.length === 0 ? (
          <div className="p-8">
            <AdminEmpty
              title="No users found"
              detail="Try adjusting your role filter or search query."
            />
          </div>
        ) : (
          <>
            <BulkSelectionBar count={selection.selectedCount} onClear={selection.clear} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="w-10 px-3 py-3 text-center">
                      <SelectAllCheckbox
                        checked={selection.allSelected}
                        indeterminate={selection.someSelected}
                        onChange={selection.toggleAll}
                        label="Select all users"
                      />
                    </th>
                    <th className="w-11 px-2 py-3 text-center">#</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((user, index) => {
                    const isSelf =
                      Boolean(user.email) &&
                      user.email?.toLowerCase() === currentEmail;
                    const isBusy = busyUserId === user.id;

                    return (
                      <tr
                        key={user.id}
                        className={cn(
                          "transition-colors hover:bg-slate-50/70",
                          selection.isSelected(user.id) && "bg-indigo-50/30",
                        )}
                      >
                        <td className="px-3 py-3 text-center">
                          <RowSelectCheckbox
                            checked={selection.isSelected(user.id)}
                            onChange={() => selection.toggleOne(user.id)}
                            label={`Select ${user.fullName}`}
                          />
                        </td>
                        <RowNumberCell index={index} page={page} pageSize={PAGE_SIZE} />
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80">
                              {initials(user.fullName)}
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                                <span>{user.fullName}</span>
                                {isSelf ? (
                                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                                    You
                                  </span>
                                ) : null}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {user.email ?? user.phone ?? "—"}
                                {user.email && user.phone ? ` · ${user.phone}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Role for ${user.fullName}`}
                              value={user.role}
                              disabled={isSelf || isBusy}
                              onChange={(e) => {
                                const nextRole = e.target.value as UserRoleValue;
                                if (nextRole !== user.role) {
                                  setRoleConfirm({ user, nextRole });
                                }
                              }}
                              className={cn(
                                "h-8 rounded-lg border px-2.5 text-xs font-semibold transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
                                roleBadgeClass(user.role),
                              )}
                            >
                              {roleOptions.map((opt) => (
                                <option
                                  key={opt.value}
                                  value={opt.value}
                                  className="bg-white text-slate-900"
                                >
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={isSelf || isBusy}
                            onClick={() => void toggleActiveStatus(user)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
                              user.isActive
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                user.isActive ? "bg-emerald-500" : "bg-rose-500",
                              )}
                            />
                            {user.isActive ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                          {user.lastLoginAt
                            ? formatDhakaDateTime(user.lastLoginAt)
                            : "Never"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                          {formatDhakaDateTime(user.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {pages > 1 ? (
        <InventoryPager
          page={page}
          pages={pages}
          total={total}
          pageSize={PAGE_SIZE}
          onPage={setPage}
        />
      ) : null}

      {/* Role Change Confirmation Modal */}
      {roleConfirm ? (
        <InventoryDialog
          titleId="rbac-role-confirm-title"
          onClose={() => setRoleConfirm(null)}
          title="Confirm Role Change"
          description={`Change ${roleConfirm.user.fullName}'s role from ${getRoleLabel(roleConfirm.user.role)} to ${getRoleLabel(roleConfirm.nextRole)}?`}
        >
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              If this change lowers the user&apos;s access level, all of their active
              sessions will be immediately revoked and they will need to sign in again.
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleConfirm(null)}
                className={adminButtonClass.secondary}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyUserId === roleConfirm.user.id}
                onClick={() => void confirmRoleChange()}
                className={adminButtonClass.primary}
              >
                {busyUserId === roleConfirm.user.id
                  ? "Updating..."
                  : "Confirm Change"}
              </button>
            </div>
          </div>
        </InventoryDialog>
      ) : null}

      {/* Create Staff User Modal */}
      {createOpen ? (
        <InventoryDialog
          titleId="rbac-create-staff-title"
          onClose={() => setCreateOpen(false)}
          title="Create Staff User"
          description="Provision a new staff account using any system or custom admin role."
        >
          <form onSubmit={(e) => void handleCreateStaff(e)} className="space-y-4">
            {createError ? <AdminNotice tone="warning">{createError}</AdminNotice> : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={createDraft.fullName}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, fullName: e.target.value }))
                }
                placeholder="e.g. Rahim Uddin"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                required
                value={createDraft.email}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, email: e.target.value }))
                }
                placeholder="staff@implesia.com"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Temporary Password (min 12 characters)
              </label>
              <input
                type="password"
                required
                minLength={12}
                value={createDraft.password}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, password: e.target.value }))
                }
                placeholder="Enter a strong passphrase"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Staff Role
                </label>
                <select
                  value={createDraft.role}
                  onChange={(e) =>
                    setCreateDraft((d) => ({
                      ...d,
                      role: e.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {staffRoleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                      {!opt.isSystem ? " (Custom)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={createDraft.isActive}
                    onChange={(e) =>
                      setCreateDraft((d) => ({ ...d, isActive: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Account active immediately
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className={adminButtonClass.secondary}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className={adminButtonClass.primary}
              >
                {creating ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </InventoryDialog>
      ) : null}
    </div>
  );
}
