"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  adminButtonClass,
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
  const [matrix, setMatrix] = useState<RolesMatrixResponse | null>(null);
  const [pending, setPending] = useState<Record<string, ModuleAccessLevel>>({});
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
        if (!cancelled) setMatrix(data);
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

  const effectiveSlugPreview =
    createDraft.slug.trim() || slugPreview(createDraft.label) || "custom_role";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <AdminPageHeader
          title="Roles & Permissions"
          description="Create custom staff roles and customize module-level permissions enforced across /api/v1/admin/* and the Admin UI."
        />
        {matrix ? (
          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              disabled={saving || resetting}
              onClick={() => {
                setCreateError("");
                setCreateOpen(true);
              }}
              className={cn(
                adminButtonClass.primary,
                "inline-flex shrink-0 items-center gap-1.5",
              )}
            >
              <MaterialIcon name="add" className="text-[17px]" />
              <span>Create Role</span>
            </button>
            <button
              type="button"
              disabled={saving || resetting}
              onClick={() => setConfirmResetOpen(true)}
              className={cn(
                adminButtonClass.secondary,
                "inline-flex shrink-0 items-center gap-1.5",
              )}
            >
              <MaterialIcon name="restart_alt" className="text-[17px]" />
              <span>Reset Defaults</span>
            </button>
          </div>
        ) : null}
      </div>

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}
      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}

      {/* Sticky / Inline Unsaved Changes Bar */}
      {dirtyUpdates.length > 0 ? (
        <div className="sticky top-[72px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/95 px-4 py-3 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
            <MaterialIcon name="pending_actions" className="text-[19px] text-indigo-600" />
            <span>
              {dirtyUpdates.length} unsaved change
              {dirtyUpdates.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleDiscard}
              className="rounded-lg border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <MaterialIcon name="save" className="text-[15px]" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}

      {matrix === null ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <AdminLoading />
        </div>
      ) : (
        <>
          {/* Role Summary Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {matrix.roles.map((role) => (
              <div
                key={role.role}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1.5 truncate text-sm font-bold text-slate-900">
                        <span className="truncate">{role.label}</span>
                        {!role.editable ? (
                          <span
                            title="System-protected role. Permissions cannot be modified."
                            className="inline-flex shrink-0 items-center text-slate-400"
                          >
                            <MaterialIcon name="lock" className="text-[14px]" />
                          </span>
                        ) : null}
                      </h3>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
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
                        ? "Storefront"
                        : role.isSystem
                          ? "System"
                          : "Custom"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {role.description || "Custom staff role with configurable module access."}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 tabular-nums">
                    <MaterialIcon name="group" className="text-[13px] text-slate-500" />
                    {role.userCount} {role.userCount === 1 ? "user" : "users"}
                  </span>

                  {!role.isSystem ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(role)}
                        className="inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <MaterialIcon name="edit" className="text-[13px]" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void openDeleteModal(role)}
                        className="inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <MaterialIcon name="delete" className="text-[13px]" />
                        Delete
                      </button>
                    </div>
                  ) : (
                    <span
                      className={cn(
                        "font-semibold",
                        role.editable ? "text-indigo-600" : "text-slate-400",
                      )}
                    >
                      {role.editable ? "Editable" : "Locked"}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Interactive Permission Matrix Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">
                Module Permission Matrix
              </h2>
              <p className="text-xs text-slate-500">
                Customize module access for Editor, Viewer, and all custom staff roles.
                Superadmin (Full) and Customer (No Admin Access) are locked by security policy.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="w-[260px] px-4 py-3">Module</th>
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
                              className="inline-flex text-slate-400"
                            >
                              <MaterialIcon name="lock" className="text-[13px]" />
                            </span>
                          ) : null}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {modulesList.map((mod) => (
                    <tr
                      key={mod.key}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-slate-900">{mod.label}</p>
                        {mod.description ? (
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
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
                                  "h-8 w-full max-w-[155px] cursor-pointer rounded-lg border px-2.5 text-xs font-semibold outline-none transition focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60",
                                  optStyle,
                                  isDirty && "ring-2 ring-indigo-500/70",
                                )}
                              >
                                {ACCESS_OPTIONS.map((opt) => (
                                  <option
                                    key={opt.value}
                                    value={opt.value}
                                    className="bg-white text-slate-900"
                                  >
                                    {opt.label}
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
                  ))}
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
          title="Create Custom Staff Role"
          description="Define a new admin role and optionally copy starting permissions from an existing role."
        >
          <form onSubmit={(e) => void handleCreateRole(e)} className="space-y-4">
            {createError ? <AdminNotice tone="warning">{createError}</AdminNotice> : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Role Name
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
                placeholder="e.g. Order Manager, Accountant, Warehouse Staff"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Slug preview:{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
                  {effectiveSlugPreview}
                </code>
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Description (optional)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={createDraft.description}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, description: e.target.value }))
                }
                placeholder="Briefly describe what this role is responsible for."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Start permissions from
              </label>
              <select
                value={createDraft.cloneFromRole}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, cloneFromRole: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Blank (No Access on all modules)</option>
                {cloneableRoles.map((r) => (
                  <option key={r.role} value={r.role}>
                    Copy from {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={createBusy}
                onClick={() => setCreateOpen(false)}
                className={adminButtonClass.secondary}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createBusy}
                className={adminButtonClass.primary}
              >
                {createBusy ? "Creating..." : "Create Role"}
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Role Name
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Description
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={editDraft.description}
                onChange={(e) =>
                  setEditDraft((d) => ({ ...d, description: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditingRole(null)}
                className={adminButtonClass.secondary}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editBusy}
                className={adminButtonClass.primary}
              >
                {editBusy ? "Saving..." : "Save Role"}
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
          description="Check assigned users and safely reassign them before removing this custom role."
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
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                      <strong>
                        {deleteImpact.assignedUsersCount} user
                        {deleteImpact.assignedUsersCount === 1 ? "" : "s"}
                      </strong>{" "}
                      currently hold this role. Select a replacement role below. Their active
                      sessions will be revoked so the new permissions apply immediately.
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Reassign users to
                      </label>
                      <select
                        value={reassignTo}
                        onChange={(e) => setReassignTo(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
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
                  <p className="text-xs leading-relaxed text-slate-600">
                    No users are currently assigned to <strong>{deletingRole.label}</strong>.
                    Deleting it will permanently remove the role and its permission rules.
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={() => setDeletingRole(null)}
                    className={adminButtonClass.secondary}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleteBusy || !deleteImpact.canDelete}
                    onClick={() => void handleConfirmDelete()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    {deleteBusy ? "Deleting..." : "Confirm Delete"}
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
          aria-label="Reset role permissions to defaults"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetting) {
              setConfirmResetOpen(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <MaterialIcon name="restart_alt" className="text-[22px]" />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Reset system defaults?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  This will restore all module permissions for <strong>Editor</strong> and{" "}
                  <strong>Viewer</strong> back to the built-in defaults. Custom roles,
                  Superadmin, and Customer remain untouched.
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleConfirmReset()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {resetting ? "Resetting…" : "Confirm Reset"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
