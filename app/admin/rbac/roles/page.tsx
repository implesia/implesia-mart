"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { InventoryDialog } from "@/app/admin/inventory/_components/inventory-dialog";
import type { ModuleAccessLevel } from "@/lib/admin/staff-role";
import { MartApiError } from "@/lib/mart-api/products";
import {
  createRole,
  deleteRole,
  fetchRolesMatrix,
  getRoleDeleteImpact,
  resetRolesMatrix,
  updateRole,
  updateRolesMatrix,
  type RoleDefinition,
  type RoleDeleteImpact,
  type RolePermissionUpdateItem,
  type RolesMatrixResponse,
} from "@/lib/mart-api/users";
import { refreshAdminSession } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const ACCESS_OPTIONS: Array<{
  value: ModuleAccessLevel;
  label: string;
  selectClass: string;
}> = [
  {
    value: "none",
    label: "No Access",
    selectClass: "border-slate-200 bg-slate-100 text-slate-600",
  },
  {
    value: "read_only",
    label: "Read Only",
    selectClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  {
    value: "read_write",
    label: "Read & Write",
    selectClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  {
    value: "full",
    label: "Full Access",
    selectClass: "border-purple-200 bg-purple-50 text-purple-700",
  },
];

const ACCESS_BADGE: Record<
  string,
  { label: string; className: string; icon: string }
> = {
  full: {
    label: "Full Access",
    className: "border-purple-200 bg-purple-50 text-purple-700",
    icon: "verified",
  },
  read_write: {
    label: "Read & Write",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
    icon: "edit",
  },
  read_only: {
    label: "Read Only",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    icon: "visibility",
  },
  none: {
    label: "No Access",
    className: "border-slate-200 bg-slate-100 text-slate-500",
    icon: "block",
  },
};

function cellKey(role: string, moduleKey: string) {
  return `${role}:${moduleKey}`;
}

function slugPreview(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

export default function RbacRolesPage() {
  const { tx } = useI18n();
  const [matrix, setMatrix] = useState<RolesMatrixResponse | null>(null);
  const [pending, setPending] = useState<Record<string, ModuleAccessLevel>>({});
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [moduleQuery, setModuleQuery] = useState("");
  const [mobileRoleSlug, setMobileRoleSlug] = useState<string>("");

  // Create Role modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    label: "",
    slug: "",
    description: "",
    cloneFromRole: "",
  });
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState("");

  // Edit Custom Role modal state
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [editDraft, setEditDraft] = useState({ label: "", description: "" });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState("");

  // Safe Delete Role modal state
  const [deletingRole, setDeletingRole] = useState<RoleDefinition | null>(null);
  const [deleteImpact, setDeleteImpact] = useState<RoleDeleteImpact | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [reassignTo, setReassignTo] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function reloadMatrix() {
    const data = await fetchRolesMatrix();
    setMatrix(data);
  }

  useEffect(() => {
    let cancelled = false;
    void fetchRolesMatrix()
      .then((data) => {
        if (!cancelled) {
          setMatrix(data);
          const firstEditable = data.roles.find((r) => r.editable)?.role ?? data.roles[0]?.role ?? "";
          setMobileRoleSlug((curr) => curr || firstEditable);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof MartApiError
              ? err.message
              : "Could not load roles & permissions matrix.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const originalMap = useMemo(() => {
    const map: Record<string, ModuleAccessLevel> = {};
    if (!matrix) return map;
    for (const role of matrix.roles) {
      for (const perm of role.permissions) {
        const level = perm.access as ModuleAccessLevel;
        map[cellKey(role.role, perm.moduleKey)] = level;
      }
    }
    return map;
  }, [matrix]);

  const dirtyUpdates = useMemo<RolePermissionUpdateItem[]>(() => {
    const list: RolePermissionUpdateItem[] = [];
    for (const [key, level] of Object.entries(pending)) {
      if (originalMap[key] !== level) {
        const [role, moduleKey] = key.split(":");
        if (role && moduleKey) {
          list.push({ role, moduleKey, accessLevel: level });
        }
      }
    }
    return list;
  }, [pending, originalMap]);

  const dirtyCountByRole = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of dirtyUpdates) {
      counts[item.role] = (counts[item.role] ?? 0) + 1;
    }
    return counts;
  }, [dirtyUpdates]);

  const cloneableRoles = useMemo(() => {
    if (!matrix) return [];
    return matrix.roles.filter(
      (r) => r.adminAccess && r.role !== "superadmin",
    );
  }, [matrix]);

  function handleSelectChange(
    role: string,
    moduleKey: string,
    nextLevel: ModuleAccessLevel,
  ) {
    setError("");
    setNotice("");
    const key = cellKey(role, moduleKey);
    setPending((prev) => {
      const next = { ...prev };
      if (originalMap[key] === nextLevel) {
        delete next[key];
      } else {
        next[key] = nextLevel;
      }
      return next;
    });
  }

  function handleDiscard() {
    setPending({});
    setError("");
    setNotice("");
  }

  async function handleSave() {
    if (dirtyUpdates.length === 0) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateRolesMatrix(dirtyUpdates);
      setMatrix(updated);
      setPending({});
      await refreshAdminSession();
      setNotice(
        `Saved ${dirtyUpdates.length} permission change${dirtyUpdates.length === 1 ? "" : "s"}. Changes are enforced immediately across the API and Admin UI.`,
      );
    } catch (err) {
      setError(
        err instanceof MartApiError
          ? err.message
          : "Could not save role permissions.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmReset() {
    setResetting(true);
    setError("");
    setNotice("");
    try {
      const updated = await resetRolesMatrix();
      setMatrix(updated);
      setPending({});
      setConfirmResetOpen(false);
      await refreshAdminSession();
      setNotice("System editable roles (Editor & Viewer) restored to built-in defaults.");
    } catch (err) {
      setError(
        err instanceof MartApiError
          ? err.message
          : "Could not reset permissions to defaults.",
      );
    } finally {
      setResetting(false);
    }
  }

  async function handleCreateRole(e: FormEvent) {
    e.preventDefault();
    setCreateError("");
    if (createDraft.label.trim().length < 2) {
      setCreateError("Enter a role name (at least 2 characters).");
      return;
    }
    setCreateBusy(true);
    try {
      const created = await createRole({
        label: createDraft.label,
        slug: createDraft.slug || undefined,
        description: createDraft.description,
        cloneFromRole: createDraft.cloneFromRole || null,
      });
      await reloadMatrix();
      setMobileRoleSlug(created.slug);
      setCreateOpen(false);
      setCreateDraft({ label: "", slug: "", description: "", cloneFromRole: "" });
      setNotice(
        `Created custom role "${created.label}" (${created.slug}). Configure its module permissions below.`,
      );
    } catch (err) {
      setCreateError(
        err instanceof MartApiError ? err.message : "Could not create role.",
      );
    } finally {
      setCreateBusy(false);
    }
  }

  function openEditModal(role: RoleDefinition) {
    setEditError("");
    setEditingRole(role);
    setEditDraft({ label: role.label, description: role.description });
  }

  async function handleEditRole(e: FormEvent) {
    e.preventDefault();
    if (!editingRole) return;
    setEditError("");
    if (editDraft.label.trim().length < 2) {
      setEditError("Role name must be at least 2 characters.");
      return;
    }
    setEditBusy(true);
    try {
      const updated = await updateRole(editingRole.role, {
        label: editDraft.label,
        description: editDraft.description,
      });
      await reloadMatrix();
      setEditingRole(null);
      setNotice(`Updated role "${updated.label}".`);
    } catch (err) {
      setEditError(
        err instanceof MartApiError ? err.message : "Could not update role.",
      );
    } finally {
      setEditBusy(false);
    }
  }

  async function openDeleteModal(role: RoleDefinition) {
    setDeletingRole(role);
    setDeleteImpact(null);
    setDeleteError("");
    setReassignTo("");
    setDeleteLoading(true);
    try {
      const impact = await getRoleDeleteImpact(role.role);
      setDeleteImpact(impact);
      const defaultTarget =
        impact.reassignmentTargets.find((t) => t.slug === "viewer")?.slug ??
        impact.reassignmentTargets[0]?.slug ??
        "";
      setReassignTo(defaultTarget);
    } catch (err) {
      setDeleteError(
        err instanceof MartApiError
          ? err.message
          : "Could not inspect role usage.",
      );
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingRole || !deleteImpact) return;
    if (deleteImpact.assignedUsersCount > 0 && !reassignTo) {
      setDeleteError("Select a role to reassign existing users before deleting.");
      return;
    }
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await deleteRole(
        deletingRole.role,
        deleteImpact.assignedUsersCount > 0 ? reassignTo : null,
      );
      setPending((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          if (key.startsWith(`${deletingRole.role}:`)) {
            delete next[key];
          }
        }
        return next;
      });
      await reloadMatrix();
      await refreshAdminSession();
      setNotice(
        deleteImpact.assignedUsersCount > 0
          ? `Deleted role "${deletingRole.label}" and reassigned ${deleteImpact.assignedUsersCount} user(s) to "${reassignTo}".`
          : `Deleted custom role "${deletingRole.label}".`,
      );
      setDeletingRole(null);
      setDeleteImpact(null);
    } catch (err) {
      setDeleteError(
        err instanceof MartApiError ? err.message : "Could not delete role.",
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  const modulesList = useMemo(() => {
    if (!matrix) return [];
    if (matrix.moduleDefinitions.length > 0) return matrix.moduleDefinitions;
    return matrix.modules.map((label) => ({ key: label, label, description: "" }));
  }, [matrix]);

  const filteredModules = useMemo(() => {
    const q = moduleQuery.trim().toLowerCase();
    if (!q) return modulesList;
    return modulesList.filter(
      (mod) =>
        mod.label.toLowerCase().includes(q) ||
        mod.key.toLowerCase().includes(q) ||
        (mod.description && mod.description.toLowerCase().includes(q)),
    );
  }, [modulesList, moduleQuery]);

  const activeMobileRole = useMemo(() => {
    if (!matrix || matrix.roles.length === 0) return null;
    return (
      matrix.roles.find((r) => r.role === mobileRoleSlug) ??
      matrix.roles.find((r) => r.editable) ??
      matrix.roles[0]
    );
  }, [matrix, mobileRoleSlug]);

  const customRolesCount = matrix ? matrix.roles.filter((r) => !r.isSystem).length : 0;

  const effectiveSlugPreview =
    createDraft.slug.trim() || slugPreview(createDraft.label) || "custom_role";

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <AdminPageHeader
        title={tx("Roles & Permissions")}
        description={tx("Create custom staff roles and customize module-level permissions enforced across /api/v1/admin/* and the Admin UI.")}
        action={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/admin/rbac/users"
              className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
            >
              <MaterialIcon name="group" className="text-[18px]" />
              {tx("Users")}
            </Link>
            {matrix ? (
              <>
                <button
                  type="button"
                  disabled={saving || resetting}
                  onClick={() => setConfirmResetOpen(true)}
                  className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                >
                  <MaterialIcon name="restart_alt" className="text-[17px]" />
                  <span>{tx("Reset Defaults")}</span>
                </button>
                <button
                  type="button"
                  disabled={saving || resetting}
                  onClick={() => {
                    setCreateError("");
                    setCreateOpen(true);
                  }}
                  className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
                >
                  <MaterialIcon name="add" className="text-[17px]" />
                  <span>{tx("Create Role")}</span>
                </button>
              </>
            ) : null}
          </div>
        }
      />

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}
      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}

      {/* Sticky Unsaved Changes Bar */}
      {dirtyUpdates.length > 0 ? (
        <div className="sticky top-16 z-20 flex flex-col gap-3 rounded-2xl border border-primary/25 bg-white/95 p-3.5 shadow-lg shadow-neutral-950/5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-neutral-950">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MaterialIcon name="pending_actions" className="text-[18px]" />
            </span>
            <span>
              {dirtyUpdates.length} {tx("unsaved permission change")}
              {dirtyUpdates.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              disabled={saving}
              onClick={handleDiscard}
              className={cn(adminButtonClass.secondary, "h-9 w-full justify-center px-3.5 text-xs sm:w-auto")}
            >
              {tx("Discard")}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className={cn(adminButtonClass.primary, "h-9 w-full justify-center px-4 text-xs sm:w-auto")}
            >
              {saving ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <span>{tx("Saving…")}</span>
                </>
              ) : (
                <>
                  <MaterialIcon name="save" className="text-[15px]" />
                  <span>{tx("Save Changes")}</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}

      {matrix === null ? (
        <div className="rounded-2xl bg-white p-8 ring-1 ring-neutral-200/90">
          <AdminLoading />
        </div>
      ) : (
        <>
          {/* Quick Overview Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {[
              {
                label: "Total Roles",
                value: matrix.roles.length,
                icon: "shield_person",
                accent: "bg-primary/10 text-primary",
              },
              {
                label: "Custom Roles",
                value: customRolesCount,
                icon: "tune",
                accent: "bg-teal-50 text-teal-700",
              },
              {
                label: "Modules Governed",
                value: modulesList.length,
                icon: "grid_view",
                accent: "bg-indigo-50 text-indigo-700",
              },
              {
                label: "Pending Edits",
                value: dirtyUpdates.length,
                icon: dirtyUpdates.length > 0 ? "edit_note" : "check_circle",
                accent:
                  dirtyUpdates.length > 0
                    ? "bg-amber-50 text-amber-700"
                    : "bg-emerald-50 text-emerald-700",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 ring-1 ring-neutral-200/90 sm:p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-neutral-500">{tx(stat.label)}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-neutral-950 sm:text-2xl">
                    {stat.value}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                    stat.accent,
                  )}
                >
                  <MaterialIcon name={stat.icon} className="text-[20px]" />
                </span>
              </div>
            ))}
          </div>

          {/* Role Summary Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {matrix.roles.map((role) => {
              const enabledModules = modulesList.filter((mod) => {
                const key = cellKey(role.role, mod.key);
                const perm = role.permissions.find((p) => p.moduleKey === mod.key);
                const level = (pending[key] ?? perm?.access ?? "none") as ModuleAccessLevel;
                return level !== "none";
              }).length;
              const coveragePct =
                modulesList.length > 0 ? Math.round((enabledModules / modulesList.length) * 100) : 0;
              const dirtyForRole = dirtyCountByRole[role.role] ?? 0;

              return (
                <div
                  key={role.role}
                  className={cn(
                    "flex flex-col justify-between rounded-2xl bg-white p-4 ring-1 transition-all hover:shadow-sm",
                    dirtyForRole > 0
                      ? "ring-primary/40 shadow-xs"
                      : "ring-neutral-200/90 hover:ring-neutral-300",
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="flex items-center gap-1.5 truncate text-sm font-bold text-neutral-950">
                          <span className="truncate">{role.label}</span>
                          {!role.editable ? (
                            <span
                              title={tx("System-protected role. Permissions cannot be modified.")}
                              className="inline-flex shrink-0 items-center text-neutral-400"
                            >
                              <MaterialIcon name="lock" className="text-[14px]" />
                            </span>
                          ) : null}
                        </h3>
                        <p className="mt-0.5 font-mono text-[11px] text-neutral-400">
                          {role.role}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          role.adminAccess
                            ? role.isSystem
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-teal-200 bg-teal-50 text-teal-800"
                            : "border-rose-200 bg-rose-50 text-rose-700",
                        )}
                      >
                        {!role.adminAccess
                          ? tx("Storefront")
                          : role.isSystem
                            ? tx("System")
                            : tx("Custom")}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-neutral-600">
                      {role.description || tx("Custom staff role with configurable module access.")}
                    </p>

                    {/* Module access coverage meter */}
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-neutral-500">
                        <span>{tx("Module access")}</span>
                        <span className="font-semibold text-neutral-700 tabular-nums">
                          {enabledModules}/{modulesList.length}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            role.adminAccess ? "bg-primary" : "bg-neutral-300",
                          )}
                          style={{ width: `${coveragePct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 text-[11px] font-medium text-neutral-500">
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-700 tabular-nums">
                      <MaterialIcon name="group" className="text-[13px] text-neutral-500" />
                      {role.userCount} {role.userCount === 1 ? "user" : "users"}
                    </span>

                    {!role.isSystem ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(role)}
                          className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                        >
                          <MaterialIcon name="edit" className="text-[13px]" />
                          {tx("Edit")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void openDeleteModal(role)}
                          className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <MaterialIcon name="delete" className="text-[13px]" />
                          {tx("Delete")}
                        </button>
                      </div>
                    ) : (
                      <span
                        className={cn(
                          "font-semibold",
                          role.editable ? "text-primary" : "text-neutral-400",
                        )}
                      >
                        {dirtyForRole > 0
                          ? `${dirtyForRole} edited`
                          : role.editable
                            ? tx("Editable")
                            : tx("Locked")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Permission Matrix */}
          <div className="overflow-hidden rounded-2xl bg-white shadow-2xs ring-1 ring-neutral-200/90">
            <div className="flex flex-col gap-3 border-b border-neutral-200 bg-neutral-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-neutral-950 sm:text-base">
                  {tx("Module Permission Matrix")}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {tx("Customize access for Editor, Viewer, and custom staff roles. Superadmin and Customer are policy-locked.")}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <MaterialIcon
                  name="search"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[17px] text-neutral-400"
                />
                <input
                  type="text"
                  value={moduleQuery}
                  onChange={(e) => setModuleQuery(e.target.value)}
                  placeholder={tx("Filter modules...")}
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-white pr-8 pl-9 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-primary focus:outline-none"
                />
                {moduleQuery ? (
                  <button
                    type="button"
                    aria-label={tx("Clear module filter")}
                    onClick={() => setModuleQuery("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <MaterialIcon name="close" className="text-[15px]" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Mobile & Tablet Role-by-Role Editor (< lg) */}
            <div className="lg:hidden">
              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-neutral-100 bg-white px-4 py-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {matrix.roles.map((role) => {
                  const selected = activeMobileRole?.role === role.role;
                  const dirtyCount = dirtyCountByRole[role.role] ?? 0;
                  return (
                    <button
                      key={role.role}
                      type="button"
                      onClick={() => setMobileRoleSlug(role.role)}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ring-1",
                        selected
                          ? "bg-neutral-950 text-white ring-neutral-950"
                          : "bg-neutral-50 text-neutral-700 ring-neutral-200 hover:bg-neutral-100",
                      )}
                    >
                      {!role.editable ? (
                        <MaterialIcon name="lock" className="text-[13px] opacity-75" />
                      ) : null}
                      <span>{role.label}</span>
                      {dirtyCount > 0 ? (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                            selected ? "bg-white/20 text-white" : "bg-primary/15 text-primary",
                          )}
                        >
                          {dirtyCount}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {activeMobileRole ? (
                <div className="divide-y divide-neutral-100">
                  {filteredModules.length === 0 ? (
                    <p className="p-6 text-center text-sm text-neutral-500">
                      {tx("No modules match &ldquo;")}{moduleQuery}{tx("&rdquo;.")}
                    </p>
                  ) : (
                    filteredModules.map((mod) => {
                      const perm = activeMobileRole.permissions.find((p) => p.moduleKey === mod.key);
                      const key = cellKey(activeMobileRole.role, mod.key);
                      const currentAccess = (pending[key] ?? perm?.access ?? "none") as ModuleAccessLevel;
                      const isDirty = key in pending;
                      const optStyle =
                        ACCESS_OPTIONS.find((o) => o.value === currentAccess)?.selectClass ??
                        ACCESS_OPTIONS[0].selectClass;
                      const badge = ACCESS_BADGE[currentAccess] ?? ACCESS_BADGE.none;

                      return (
                        <div key={mod.key} className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-neutral-950">{mod.label}</p>
                            {mod.description ? (
                              <p className="mt-0.5 text-xs leading-snug text-neutral-500">
                                {mod.description}
                              </p>
                            ) : null}
                          </div>

                          <div className="shrink-0 sm:w-44">
                            {activeMobileRole.editable ? (
                              <select
                                aria-label={`${activeMobileRole.label} permission for ${mod.label}`}
                                value={currentAccess}
                                disabled={saving || resetting}
                                onChange={(e) =>
                                  handleSelectChange(
                                    activeMobileRole.role,
                                    mod.key,
                                    e.target.value as ModuleAccessLevel,
                                  )
                                }
                                className={cn(
                                  "h-9 w-full cursor-pointer rounded-xl border px-3 text-xs font-semibold outline-none transition focus:ring-2 focus:ring-primary/30 disabled:opacity-60",
                                  optStyle,
                                  isDirty && "ring-2 ring-primary/70",
                                )}
                              >
                                {ACCESS_OPTIONS.map((opt) => (
                                  <option
                                    key={opt.value}
                                    value={opt.value}
                                    className="bg-white text-neutral-900"
                                  >
                                    {tx(opt.label)}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex w-full items-center justify-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold sm:w-auto",
                                  badge.className,
                                )}
                              >
                                <MaterialIcon name="lock" className="text-[13px] opacity-70" />
                                {badge.label}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </div>

            {/* Desktop Full Matrix Table (>= lg) */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/60 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    <th className="sticky left-0 z-10 w-[260px] bg-neutral-50 px-4 py-3">{tx("Module")}</th>
                    {matrix.roles.map((role) => (
                      <th key={role.role} className="min-w-[155px] px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{role.label}</span>
                          {!role.editable ? (
                            <span
                              title={
                                role.role === "superadmin"
                                  ? "Superadmin always has Full Access (system-protected)."
                                  : "Customer accounts are permanently blocked from admin modules."
                              }
                              className="inline-flex text-neutral-400"
                            >
                              <MaterialIcon name="lock" className="text-[13px]" />
                            </span>
                          ) : null}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredModules.length === 0 ? (
                    <tr>
                      <td
                        colSpan={matrix.roles.length + 1}
                        className="px-4 py-8 text-center text-sm text-neutral-500"
                      >
                        {tx("No modules match &ldquo;")}{moduleQuery}{tx("&rdquo;.")}
                      </td>
                    </tr>
                  ) : (
                    filteredModules.map((mod) => (
                      <tr
                        key={mod.key}
                        className="transition-colors hover:bg-neutral-50/70"
                      >
                        <td className="sticky left-0 z-10 bg-white px-4 py-3 align-top">
                          <p className="font-semibold text-neutral-950">{mod.label}</p>
                          {mod.description ? (
                            <p className="mt-0.5 text-[11px] leading-snug text-neutral-500">
                              {mod.description}
                            </p>
                          ) : null}
                        </td>
                        {matrix.roles.map((role) => {
                          const perm = role.permissions.find(
                            (p) => p.moduleKey === mod.key,
                          );
                          const key = cellKey(role.role, mod.key);
                          const currentAccess = (pending[key] ??
                            perm?.access ??
                            "none") as ModuleAccessLevel;
                          const isDirty = key in pending;

                          if (role.editable) {
                            const optStyle =
                              ACCESS_OPTIONS.find((o) => o.value === currentAccess)
                                ?.selectClass ?? ACCESS_OPTIONS[0].selectClass;
                            return (
                              <td
                                key={`${role.role}-${mod.key}`}
                                className="px-4 py-3 align-top"
                              >
                                <select
                                  aria-label={`${role.label} permission for ${mod.label}`}
                                  value={currentAccess}
                                  disabled={saving || resetting}
                                  onChange={(e) =>
                                    handleSelectChange(
                                      role.role,
                                      mod.key,
                                      e.target.value as ModuleAccessLevel,
                                    )
                                  }
                                  className={cn(
                                    "h-8 w-full max-w-[155px] cursor-pointer rounded-lg border px-2.5 text-xs font-semibold outline-none transition focus:ring-2 focus:ring-primary/30 disabled:opacity-60",
                                    optStyle,
                                    isDirty && "ring-2 ring-primary/70",
                                  )}
                                >
                                  {ACCESS_OPTIONS.map((opt) => (
                                    <option
                                      key={opt.value}
                                      value={opt.value}
                                      className="bg-white text-neutral-900"
                                    >
                                      {tx(opt.label)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            );
                          }

                          const badge =
                            ACCESS_BADGE[currentAccess] ?? ACCESS_BADGE.none;
                          const lockTooltip =
                            role.role === "superadmin"
                              ? "System-protected: Superadmin always retains Full Access."
                              : "System-protected: Customer accounts are permanently blocked from /admin.";

                          return (
                            <td
                              key={`${role.role}-${mod.key}`}
                              className="px-4 py-3 align-top"
                            >
                              <span
                                title={lockTooltip}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                  badge.className,
                                )}
                              >
                                <MaterialIcon
                                  name="lock"
                                  className="text-[12px] opacity-70"
                                />
                                {badge.label}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Create Custom Role Modal */}
      {createOpen ? (
        <InventoryDialog
          titleId="rbac-create-role-title"
          onClose={() => !createBusy && setCreateOpen(false)}
          title={tx("Create Custom Staff Role")}
          description={tx("Define a new admin role and optionally copy starting permissions from an existing role.")}
        >
          <form onSubmit={(e) => void handleCreateRole(e)} className="space-y-4">
            {createError ? <AdminNotice tone="warning">{createError}</AdminNotice> : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Role Name")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={createDraft.label}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, label: e.target.value }))
                }
                placeholder={tx("e.g. Order Manager, Accountant, Warehouse Staff")}
                className={adminFieldClass}
              />
              <p className="mt-1.5 text-[11px] text-neutral-500">
                {tx("Slug preview:")}{" "}
                <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-neutral-700">
                  {effectiveSlugPreview}
                </code>
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Description (optional)")}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={createDraft.description}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, description: e.target.value }))
                }
                placeholder={tx("Briefly describe what this role is responsible for.")}
                className={cn(adminFieldClass, "h-auto py-2.5")}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Start permissions from")}
              </label>
              <select
                value={createDraft.cloneFromRole}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, cloneFromRole: e.target.value }))
                }
                className={adminFieldClass}
              >
                <option value="">{tx("Blank (No Access on all modules)")}</option>
                {cloneableRoles.map((r) => (
                  <option key={r.role} value={r.role}>
                    {tx("Copy from")} {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={createBusy}
                onClick={() => setCreateOpen(false)}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={createBusy}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {createBusy ? tx("Creating...") : tx("Create Role")}
              </button>
            </div>
          </form>
        </InventoryDialog>
      ) : null}

      {/* Edit Custom Role Modal */}
      {editingRole ? (
        <InventoryDialog
          titleId="rbac-edit-role-title"
          onClose={() => !editBusy && setEditingRole(null)}
          title={`Edit Role: ${editingRole.label}`}
          description={`Update display name or description for "${editingRole.role}".`}
        >
          <form onSubmit={(e) => void handleEditRole(e)} className="space-y-4">
            {editError ? <AdminNotice tone="warning">{editError}</AdminNotice> : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Role Name")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={editDraft.label}
                onChange={(e) =>
                  setEditDraft((d) => ({ ...d, label: e.target.value }))
                }
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                {tx("Description")}
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={editDraft.description}
                onChange={(e) =>
                  setEditDraft((d) => ({ ...d, description: e.target.value }))
                }
                className={cn(adminFieldClass, "h-auto py-2.5")}
              />
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditingRole(null)}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={editBusy}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {editBusy ? tx("Saving...") : tx("Save Role")}
              </button>
            </div>
          </form>
        </InventoryDialog>
      ) : null}

      {/* Safe Delete Custom Role Modal */}
      {deletingRole ? (
        <InventoryDialog
          titleId="rbac-delete-role-title"
          onClose={() => !deleteBusy && setDeletingRole(null)}
          title={`Delete Role: ${deletingRole.label}`}
          description={tx("Check assigned users and safely reassign them before removing this custom role.")}
        >
          <div className="space-y-4">
            {deleteError ? <AdminNotice tone="warning">{deleteError}</AdminNotice> : null}

            {deleteLoading ? (
              <div className="py-6">
                <AdminLoading />
              </div>
            ) : deleteImpact ? (
              <>
                {deleteImpact.assignedUsersCount > 0 ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                      <strong>
                        {deleteImpact.assignedUsersCount} {tx("user")}
                        {deleteImpact.assignedUsersCount === 1 ? "" : "s"}
                      </strong>{" "}
                      {tx("currently hold this role. Select a replacement role below. Their active sessions will be revoked so the new permissions apply immediately.")}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-neutral-700">
                        {tx("Reassign users to")}
                      </label>
                      <select
                        value={reassignTo}
                        onChange={(e) => setReassignTo(e.target.value)}
                        className={adminFieldClass}
                      >
                        {deleteImpact.reassignmentTargets.map((target) => (
                          <option key={target.slug} value={target.slug}>
                            {target.label} ({target.slug})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-neutral-600">
                    {tx("No users are currently assigned to")} <strong>{deletingRole.label}</strong>{tx(". Deleting it will permanently remove the role and its permission rules.")}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={() => setDeletingRole(null)}
                    className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                  >
                    {tx("Cancel")}
                  </button>
                  <button
                    type="button"
                    disabled={deleteBusy || !deleteImpact.canDelete}
                    onClick={() => void handleConfirmDelete()}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50 sm:w-auto"
                  >
                    {deleteBusy ? tx("Deleting...") : tx("Confirm Delete")}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </InventoryDialog>
      ) : null}

      {/* Reset to Defaults Confirmation Modal */}
      {confirmResetOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tx("Reset role permissions to defaults")}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetting) {
              setConfirmResetOpen(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <MaterialIcon name="restart_alt" className="text-[22px]" />
              </span>
              <div>
                <h3 className="text-base font-bold text-neutral-950">
                  {tx("Reset system defaults?")}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                  {tx("This will restore all module permissions for")} <strong>{tx("Editor")}</strong> {tx("and")}{" "}
                  <strong>{tx("Viewer")}</strong> {tx("back to the built-in defaults. Custom roles, Superadmin, and Customer remain untouched.")}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmResetOpen(false)}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleConfirmReset()}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-amber-600 px-5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50 sm:w-auto"
              >
                {resetting ? tx("Resetting…") : tx("Confirm Reset")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
