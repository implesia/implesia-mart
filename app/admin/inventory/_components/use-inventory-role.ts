"use client";

import { usePathname } from "next/navigation";

import { useAdminPermissions } from "@/app/admin/_hooks/use-admin-permissions";
import { moduleForAdminPath, type AdminModuleKey } from "@/lib/admin/staff-role";

export function useInventoryWriter(explicitModule?: AdminModuleKey) {
  const pathname = usePathname();
  const { canWrite } = useAdminPermissions();
  const targetModule = explicitModule ?? moduleForAdminPath(pathname) ?? "inventory";
  return canWrite(targetModule);
}
