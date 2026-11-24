"use client";

import { useSyncExternalStore } from "react";

import {
  canFullModule,
  canReadModule,
  canWriteModule,
  isSuperadmin,
  resolveModuleAccess,
  type AdminModuleKey,
  type ModuleAccessLevel,
  type ModulePermissionsMap,
} from "@/lib/admin/staff-role";
import { readSession, type AdminSession } from "@/lib/mart-mock/store";

const SESSION_EVENT = "implesia-admin-session";

function subscribe(onStoreChange: () => void) {
  window.addEventListener(SESSION_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SESSION_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

let cachedSession: AdminSession | null | undefined;
let cachedKey = "";

function getSessionSnapshot(): AdminSession | null {
  const next = readSession();
  const key = next
    ? `${next.email}|${next.role ?? ""}|${JSON.stringify(next.permissions ?? {})}`
    : "";
  if (cachedSession !== undefined && key === cachedKey) {
    return cachedSession;
  }
  cachedKey = key;
  cachedSession = next;
  return next;
}

function getServerSnapshot(): AdminSession | null {
  return null;
}

export function useAdminPermissions(moduleKey?: AdminModuleKey): {
  role: string | null;
  email: string | null;
  permissions: ModulePermissionsMap;
  access: ModuleAccessLevel;
  canRead: boolean;
  canWrite: boolean;
  canFull: boolean;
  isSuperadmin: boolean;
} {
  const session = useSyncExternalStore(subscribe, getSessionSnapshot, getServerSnapshot);
  const role = session?.role ?? null;
  const permissions = session?.permissions ?? {};
  const access: ModuleAccessLevel = moduleKey
    ? resolveModuleAccess(role, permissions, moduleKey)
    : isSuperadmin(role)
      ? "full"
      : "none";

  return {
    role,
    email: session?.email ?? null,
    permissions,
    access,
    canRead: moduleKey ? canReadModule(role, permissions, moduleKey) : isSuperadmin(role),
    canWrite: moduleKey ? canWriteModule(role, permissions, moduleKey) : isSuperadmin(role),
    canFull: moduleKey ? canFullModule(role, permissions, moduleKey) : isSuperadmin(role),
    isSuperadmin: isSuperadmin(role),
  };
}
