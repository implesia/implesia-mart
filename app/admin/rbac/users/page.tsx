"use client";

import Link from "next/link";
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
  adminFieldClass,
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
import { useI18n } from "@/lib/i18n/provider";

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
  const { tx } = useI18n();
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
  const [showPassword, setShowPassword] = useState(false);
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
  const hasFilters = roleFilter !== "all" || statusFilter !== "all" || appliedSearch.length > 0;
  const activePct = summary.totalUsers > 0 ? Math.round((summary.activeCount / summary.totalUsers) * 100) : 0;

  function resetFilters() {
    setRoleFilter("all");
    setStatusFilter("all");
    setSearchInput("");
    setAppliedSearch("");
    setPage(1);
  }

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
      setShowPassword(false);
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
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <AdminPageHeader
        title={tx("User Accounts")}
        description={tx("Manage staff roles, custom RBAC permissions, customer accounts, and active access across Implesia Mart.")}
        action={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Link
              href="/admin/rbac/roles"
              className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
            >
              <MaterialIcon name="shield_person" className="text-[18px]" />
              {tx("Manage Roles")}
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreateError("");
                setShowPassword(false);
                setCreateOpen(true);
              }}
              className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
            >
              <MaterialIcon name="person_add" className="text-[18px]" />
              {tx("Create Staff User")}
            </button>
          </div>
        }
      />

      {/* Interactive KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {[
          {
            label: "Total Users",
            value: summary.totalUsers,
            sub: "All registered accounts",
            icon: "group",
            accent: "bg-slate-100 text-slate-700",
            active: roleFilter === "all" && statusFilter === "all",
            onClick: () => {
              setRoleFilter("all");
              setStatusFilter("all");
              setPage(1);
            },
          },
          {
            label: "Staff Accounts",
            value: summary.staffCount,
            sub: "Admin panel access",
            icon: "admin_panel_settings",
            accent: "bg-indigo-50 text-indigo-700",
            active: roleFilter === "staff",
            onClick: () => {
              setRoleFilter("staff");
              setStatusFilter("all");
              setPage(1);
            },
          },
          {
            label: "Customers",
            value: summary.customerCount,
            sub: "Storefront shoppers",
            icon: "shopping_bag",
            accent: "bg-teal-50 text-teal-700",
            active: roleFilter === "customer",
            onClick: () => {
              setRoleFilter("customer");
              setStatusFilter("all");
              setPage(1);
            },
          },
          {
            label: "Active Accounts",
            value: summary.activeCount,
            sub: `${activePct}% of total`,
            icon: "check_circle",
            accent: "bg-emerald-50 text-emerald-700",
            active: statusFilter === "active",
            onClick: () => {
              setStatusFilter(statusFilter === "active" ? "all" : "active");
              setPage(1);
            },
          },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={kpi.onClick}
            className={cn(
              "group flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 text-left ring-1 transition-all hover:-translate-y-0.5 hover:shadow-sm sm:p-4",
              kpi.active
                ? "ring-primary/40 shadow-xs"
                : "ring-neutral-200/90 hover:ring-neutral-300",
            )}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-neutral-500">{tx(kpi.label)}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-neutral-950 sm:text-2xl">
                {kpi.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-neutral-400">{kpi.sub}</p>
            </div>
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105",
                kpi.accent,
              )}
            >
              <MaterialIcon name={kpi.icon} className="text-[20px]" />
            </div>
          </button>
        ))}
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-neutral-200/90 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="grid grid-cols-3 rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 sm:inline-flex">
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
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  roleFilter === tab.id
                    ? "bg-white text-neutral-950 shadow-2xs"
                    : "text-neutral-600 hover:text-neutral-950",
                )}
              >
                {tx(tab.label)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              aria-label={tx("Filter by specific role")}
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 min-w-0 rounded-xl border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-700 focus:border-primary focus:outline-none"
            >
              <option value="all">{tx("Role: All")}</option>
              <option value="staff">{tx("All Staff Roles")}</option>
              {roleOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                  {!opt.isSystem ? " (Custom)" : ""}
                </option>
              ))}
            </select>

            <select
              aria-label={tx("Filter by status")}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "all" | "active" | "inactive");
                setPage(1);
              }}
              className="h-9 min-w-0 rounded-xl border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-700 focus:border-primary focus:outline-none"
            >
              <option value="all">{tx("Status: All")}</option>
              <option value="active">{tx("Active Only")}</option>
              <option value="inactive">{tx("Inactive Only")}</option>
            </select>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative min-w-0 flex-1 lg:w-72">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-neutral-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tx("Search name, email, or phone...")}
              className="h-9 w-full rounded-xl border border-neutral-200 bg-white pr-8 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary focus:outline-none"
            />
            {searchInput ? (
              <button
                type="button"
                aria-label={tx("Clear search")}
                onClick={() => {
                  setSearchInput("");
                  if (appliedSearch) {
                    setAppliedSearch("");
                    setPage(1);
                  }
                }}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <MaterialIcon name="close" className="text-[16px]" />
              </button>
            ) : null}
          </div>
          <button type="submit" className={cn(adminButtonClass.secondary, "h-9 px-3.5 text-xs")}>
            {tx("Search")}
          </button>
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
            >
              <MaterialIcon name="restart_alt" className="text-[16px]" />
              {tx("Reset")}
            </button>
          ) : null}
        </form>
      </div>

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}

      {/* Users Directory: Mobile Card View + Desktop Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-2xs ring-1 ring-neutral-200/90">
        {users === null ? (
          <div className="p-8">
            <AdminLoading />
          </div>
        ) : users.length === 0 ? (
          <div className="p-8">
            <AdminEmpty
              title={tx("No users found")}
              detail="Try adjusting your role filter or search query."
            />
          </div>
        ) : (
          <>
            <BulkSelectionBar count={selection.selectedCount} onClear={selection.clear} />

            {/* Mobile Card List (< md) */}
            <div className="divide-y divide-neutral-100 md:hidden">
              {users.map((user, index) => {
                const isSelf =
                  Boolean(user.email) &&
                  user.email?.toLowerCase() === currentEmail;
                const isBusy = busyUserId === user.id;
                const rowNumber = (page - 1) * PAGE_SIZE + index + 1;

                return (
                  <div
                    key={user.id}
                    className={cn(
                      "space-y-3 p-4 transition-colors",
                      selection.isSelected(user.id) && "bg-primary/[0.04]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <RowSelectCheckbox
                          checked={selection.isSelected(user.id)}
                          onChange={() => selection.toggleOne(user.id)}
                          label={`Select ${user.fullName}`}
                        />
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {initials(user.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-neutral-950">
                            <span className="truncate">{user.fullName}</span>
                            {isSelf ? (
                              <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                                {tx("You")}
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-xs text-neutral-500">
                            {user.email ?? user.phone ?? "—"}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500 tabular-nums">
                        #{rowNumber}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="mb-1 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
                          {tx("Role")}
                        </p>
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
                            "h-9 w-full rounded-xl border px-2.5 text-xs font-semibold transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
                            roleBadgeClass(user.role),
                          )}
                        >
                          {roleOptions.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-white text-neutral-900"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <p className="mb-1 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
                          {tx("Status")}
                        </p>
                        <button
                          type="button"
                          disabled={isSelf || isBusy}
                          onClick={() => void toggleActiveStatus(user)}
                          className={cn(
                            "inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
                            user.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              user.isActive ? "bg-emerald-500" : "bg-rose-500",
                            )}
                          />
                          {user.isActive ? tx("Active") : tx("Inactive")}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-neutral-50/80 px-3 py-2 text-[11px] text-neutral-500">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-medium text-neutral-400">{tx("Last login")}</span>
                        <span className="truncate font-medium text-neutral-700 tabular-nums">
                          {user.lastLoginAt ? formatDhakaDateTime(user.lastLoginAt) : tx("Never")}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] font-medium text-neutral-400">{tx("Created")}</span>
                        <span className="truncate font-medium text-neutral-700 tabular-nums">
                          {formatDhakaDateTime(user.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/80 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    <th className="w-10 px-3 py-3 text-center">
                      <SelectAllCheckbox
                        checked={selection.allSelected}
                        indeterminate={selection.someSelected}
                        onChange={selection.toggleAll}
                        label={tx("Select all users")}
                      />
                    </th>
                    <th className="w-11 px-2 py-3 text-center">#</th>
                    <th className="px-4 py-3">{tx("User")}</th>
                    <th className="px-4 py-3">{tx("Role")}</th>
                    <th className="px-4 py-3">{tx("Status")}</th>
                    <th className="px-4 py-3">{tx("Last Login")}</th>
                    <th className="px-4 py-3">{tx("Created")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {users.map((user, index) => {
                    const isSelf =
                      Boolean(user.email) &&
                      user.email?.toLowerCase() === currentEmail;
                    const isBusy = busyUserId === user.id;

                    return (
                      <tr
                        key={user.id}
                        className={cn(
                          "transition-colors hover:bg-neutral-50/70",
                          selection.isSelected(user.id) && "bg-primary/[0.04]",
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
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                              {initials(user.fullName)}
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 truncate font-semibold text-neutral-950">
                                <span>{user.fullName}</span>
                                {isSelf ? (
                                  <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                                    {tx("You")}
                                  </span>
                                ) : null}
                              </p>
                              <p className="truncate text-xs text-neutral-500">
                                {user.email ?? user.phone ?? "—"}
                                {user.email && user.phone ? ` · ${user.phone}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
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
                                className="bg-white text-neutral-900"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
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
                                "size-1.5 rounded-full",
                                user.isActive ? "bg-emerald-500" : "bg-rose-500",
                              )}
                            />
                            {user.isActive ? tx("Active") : tx("Inactive")}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-600 tabular-nums">
                          {user.lastLoginAt
                            ? formatDhakaDateTime(user.lastLoginAt)
                            : tx("Never")}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-500 tabular-nums">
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
          title={tx("Confirm Role Change")}
          description={`Update access level for ${roleConfirm.user.fullName}.`}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-neutral-50 p-3.5 ring-1 ring-neutral-200/80">
              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold",
                  roleBadgeClass(roleConfirm.user.role),
                )}
              >
                {getRoleLabel(roleConfirm.user.role)}
              </span>
              <MaterialIcon name="arrow_forward" className="text-[18px] text-neutral-400" />
              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold",
                  roleBadgeClass(roleConfirm.nextRole),
                )}
              >
                {getRoleLabel(roleConfirm.nextRole)}
              </span>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <MaterialIcon name="security" className="mt-0.5 shrink-0 text-[16px] text-amber-700" />
              <span>
                {tx("If this change lowers the user&apos;s access level, all of their active sessions will be immediately revoked and they will need to sign in again.")}
              </span>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setRoleConfirm(null)}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={busyUserId === roleConfirm.user.id}
                onClick={() => void confirmRoleChange()}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {busyUserId === roleConfirm.user.id
                  ? tx("Updating...")
                  : tx("Confirm Change")}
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
          title={tx("Create Staff User")}
          description={tx("Provision a new staff account using any system or custom admin role.")}
        >
          <form onSubmit={(e) => void handleCreateStaff(e)} className="space-y-4">
            {createError ? <AdminNotice tone="warning">{createError}</AdminNotice> : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Full Name")}
              </label>
              <input
                type="text"
                required
                value={createDraft.fullName}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, fullName: e.target.value }))
                }
                placeholder={tx("e.g. Rahim Uddin")}
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Email Address")}
              </label>
              <input
                type="email"
                required
                value={createDraft.email}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, email: e.target.value }))
                }
                placeholder={tx("staff@implesia.com")}
                className={adminFieldClass}
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-neutral-700">
                  {tx("Temporary Password")}
                </label>
                <span
                  className={cn(
                    "text-[11px] font-medium tabular-nums",
                    createDraft.password.length >= 12 ? "text-emerald-700" : "text-neutral-400",
                  )}
                >
                  {createDraft.password.length} {tx("/ 12 min")}
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={12}
                  value={createDraft.password}
                  onChange={(e) =>
                    setCreateDraft((d) => ({ ...d, password: e.target.value }))
                  }
                  placeholder={tx("Enter a strong passphrase (12+ chars)")}
                  className={cn(adminFieldClass, "pr-10")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <MaterialIcon
                    name={showPassword ? "visibility_off" : "visibility"}
                    className="text-[18px]"
                  />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Staff Role")}
                </label>
                <select
                  value={createDraft.role}
                  onChange={(e) =>
                    setCreateDraft((d) => ({
                      ...d,
                      role: e.target.value,
                    }))
                  }
                  className={adminFieldClass}
                >
                  {staffRoleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                      {!opt.isSystem ? " (Custom)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <label className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl bg-neutral-50 px-3 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200/80">
                  <input
                    type="checkbox"
                    checked={createDraft.isActive}
                    onChange={(e) =>
                      setCreateDraft((d) => ({ ...d, isActive: e.target.checked }))
                    }
                    className="size-4 accent-primary"
                  />
                  {tx("Account active immediately")}
                </label>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={creating}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {creating ? tx("Creating...") : tx("Create User")}
              </button>
            </div>
          </form>
        </InventoryDialog>
      ) : null}
    </div>
  );
}
