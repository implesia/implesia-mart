/**
 * Phase 14: Partner Custom Domain API client (`/api/dropshipper/store/domains*`).
 */

import { authorizedFetch, MartApiError } from "@/lib/mart-api/products";

export type DnsValidationRecord = {
  type: string;
  name: string;
  value: string;
  purpose: string;
};

export type CustomDomainStatus =
  | "pending_dns"
  | "verifying"
  | "active"
  | "failed"
  | "suspended"
  | "removed";

export type CustomDomainSslStatus =
  | "pending"
  | "initializing"
  | "pending_validation"
  | "active"
  | "failed";

export type StoreCustomDomainItem = {
  id: string;
  hostname: string;
  status: CustomDomainStatus;
  ssl_status: CustomDomainSslStatus;
  is_primary: boolean;
  is_apex: boolean;
  apex_warning: string | null;
  validation_records: DnsValidationRecord[];
  last_checked_at: string | null;
  verified_at: string | null;
  suspended_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

async function bffDomainJson<T>(subpath: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/dropshipper/store/${subpath}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: unknown; message?: unknown };
      if (typeof data.detail === "string" && data.detail) msg = data.detail;
      else if (typeof data.message === "string" && data.message) msg = data.message;
    } catch {
      /* ignore */
    }
    throw new MartApiError(msg);
  }
  return (await res.json()) as T;
}

export function listStoreDomains(): Promise<StoreCustomDomainItem[]> {
  return bffDomainJson<StoreCustomDomainItem[]>("domains");
}

export function addStoreDomain(hostname: string): Promise<StoreCustomDomainItem> {
  return bffDomainJson<StoreCustomDomainItem>("domains", {
    method: "POST",
    body: JSON.stringify({ hostname }),
  });
}

export function checkStoreDomainNow(domainId: string): Promise<StoreCustomDomainItem> {
  return bffDomainJson<StoreCustomDomainItem>(
    `domains/${encodeURIComponent(domainId)}/check`,
    { method: "POST" },
  );
}

export function setPrimaryStoreDomain(domainId: string): Promise<StoreCustomDomainItem> {
  return bffDomainJson<StoreCustomDomainItem>(
    `domains/${encodeURIComponent(domainId)}/primary`,
    { method: "POST" },
  );
}

export function removeStoreDomain(domainId: string): Promise<{ removed: boolean }> {
  return bffDomainJson<{ removed: boolean }>(
    `domains/${encodeURIComponent(domainId)}`,
    { method: "DELETE" },
  );
}

async function adminDomainJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authorizedFetch(`/api/v1/admin/dropshippers/${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: unknown; message?: unknown };
      if (typeof data.detail === "string" && data.detail) msg = data.detail;
      else if (typeof data.message === "string" && data.message) msg = data.message;
    } catch {
      /* ignore */
    }
    throw new MartApiError(msg);
  }
  return (await res.json()) as T;
}

export function adminListPartnerDomains(
  partnerId: string,
): Promise<StoreCustomDomainItem[]> {
  return adminDomainJson<StoreCustomDomainItem[]>(
    `${encodeURIComponent(partnerId)}/domains`,
  );
}

export function adminAddPartnerDomain(
  partnerId: string,
  hostname: string,
  overridePlan = false,
): Promise<StoreCustomDomainItem> {
  return adminDomainJson<StoreCustomDomainItem>(
    `${encodeURIComponent(partnerId)}/domains`,
    {
      method: "POST",
      body: JSON.stringify({ hostname, override_plan: overridePlan }),
    },
  );
}

export function adminCheckPartnerDomain(
  partnerId: string,
  domainId: string,
): Promise<StoreCustomDomainItem> {
  return adminDomainJson<StoreCustomDomainItem>(
    `${encodeURIComponent(partnerId)}/domains/${encodeURIComponent(domainId)}/check`,
    { method: "POST" },
  );
}

export function adminSetPartnerPrimaryDomain(
  partnerId: string,
  domainId: string,
): Promise<StoreCustomDomainItem> {
  return adminDomainJson<StoreCustomDomainItem>(
    `${encodeURIComponent(partnerId)}/domains/${encodeURIComponent(domainId)}/primary`,
    { method: "POST" },
  );
}

export function adminRemovePartnerDomain(
  partnerId: string,
  domainId: string,
): Promise<{ removed: boolean }> {
  return adminDomainJson<{ removed: boolean }>(
    `${encodeURIComponent(partnerId)}/domains/${encodeURIComponent(domainId)}`,
    { method: "DELETE" },
  );
}
