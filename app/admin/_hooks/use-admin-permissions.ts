"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  canFullModule,
  canReadModule,
  canWriteModule,
  resolveModuleAccess,
  type AdminModuleKey,
  type ModuleAccessLevel,
  type ModulePermissionsMap,
} from "@/lib/admin/staff-role";
import {
  readSession,
  refreshAdminSession,
  type AdminSession,
} from "@/lib/mart-mock/store";

const SESSION_EVENT = "implesia-admin-session";

function subscribeSession(onStoreChange: () => void) {
  window.addEventListener(SESSION_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SESSION_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

let cachedSession: AdminSession | null = null;
let cachedKey = "";

function getSessionSnapshot(): AdminSession | null {
  const next = readSession();
  const nextKey = next
    ? `${next.email}|${next.role ?? ""}|${JSON.stringify(next.permissions ?? {})}`
    : "";
  if (nextKey === cachedKey) return cachedSession;
  cachedKey = nextKey;
  cachedSession = next;
  return next;
}

export function useAdminPermissions() {
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    () => null,
  );

  const role = session?.role ?? null;
  const permissions: ModulePermissionsMap | null = session?.permissions ?? null;

  const accessOf = useCallback(
    (moduleKey: AdminModuleKey | string): ModuleAccessLevel =>
      resolveModuleAccess(role, permissions, moduleKey),
    [role, permissions],
  );

  const canRead = useCallback(
    (moduleKey: AdminModuleKey | string): boolean =>
      canReadModule(role, permissions, moduleKey),
    [role, permissions],
  );

  const canWrite = useCallback(
    (moduleKey: AdminModuleKey | string): boolean =>
      canWriteModule(role, permissions, moduleKey),
    [role, permissions],
  );

  const canFull = useCallback(
    (moduleKey: AdminModuleKey | string): boolean =>
      canFullModule(role, permissions, moduleKey),
    [role, permissions],
  );

  const refreshPermissions = useCallback(async () => {
    await refreshAdminSession();
  }, []);

  return {
    session,
    role,
    permissions,
    isSuperadmin: role === "superadmin",
    accessOf,
    canRead,
    canWrite,
    canFull,
    refreshPermissions,
  };
}
