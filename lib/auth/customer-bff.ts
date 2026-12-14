import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  CUSTOMER_ACCESS_COOKIE,
  CUSTOMER_REFRESH_COOKIE,
  customerAccessCookieOptions,
  customerClearedCookieOptions,
  customerRefreshCookieOptions,
} from "./customer-cookies";
import { shareRefresh, type TokenPair } from "./refresh";

const API = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";

const customerRefreshJobs = new Map<string, Promise<TokenPair | null>>();

function secureCookie(): boolean {
  return process.env.NODE_ENV === "production";
}

export function applyCustomerPair(response: NextResponse, pair: TokenPair): void {
  const secure = secureCookie();
  response.cookies.set(
    CUSTOMER_ACCESS_COOKIE,
    pair.access,
    customerAccessCookieOptions(secure),
  );
  response.cookies.set(
    CUSTOMER_REFRESH_COOKIE,
    pair.refresh,
    customerRefreshCookieOptions(secure),
  );
}

export function clearCustomerCookies(response: NextResponse): void {
  const options = customerClearedCookieOptions(secureCookie());
  response.cookies.set(CUSTOMER_ACCESS_COOKIE, "", options);
  response.cookies.set(CUSTOMER_REFRESH_COOKIE, "", options);
}

async function exchangeCustomerRefreshToken(
  refreshToken: string,
): Promise<TokenPair | null> {
  try {
    const res = await fetch(`${API}/api/v1/customer/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    if (!body.access_token || !body.refresh_token) return null;
    return { access: body.access_token, refresh: body.refresh_token };
  } catch {
    return null;
  }
}

function rotateCustomerOnce(refreshToken: string): Promise<TokenPair | null> {
  return shareRefresh(customerRefreshJobs, refreshToken, () =>
    exchangeCustomerRefreshToken(refreshToken),
  );
}

export type RawCustomerProfile = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  email_verified_at?: string | null;
  district: string | null;
  area: string | null;
  address: string | null;
  avatar_url?: string | null;
  created_at: string;
};

export type FormattedCustomerProfile = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  emailVerifiedAt: string | null;
  district: string | null;
  area: string | null;
  address: string | null;
  avatarUrl: string | null;
  createdAt: string;
};

export function formatCustomerProfile(
  raw: RawCustomerProfile,
): FormattedCustomerProfile {
  const resolvedAvatar = raw.avatar_url ? mediaUrl(raw.avatar_url) : "";
  return {
    id: raw.id,
    fullName: raw.full_name,
    phone: raw.phone,
    email: raw.email,
    emailVerifiedAt: raw.email_verified_at ?? null,
    district: raw.district,
    area: raw.area,
    address: raw.address,
    avatarUrl: resolvedAvatar || null,
    createdAt: raw.created_at,
  };
}

export async function readCustomerProfile(
  access: string,
): Promise<FormattedCustomerProfile | null> {
  try {
    const response = await fetch(`${API}/api/v1/customer/profile`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${access}`,
      },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const body = (await response.json()) as RawCustomerProfile;
    return formatCustomerProfile(body);
  } catch {
    return null;
  }
}

const JWT_EXPIRY_SKEW_SECONDS = 30;

/**
 * Lightweight base64url JWT `exp` check (no signature verification — backend
 * validates signatures). Returns true if the token is malformed, missing `exp`,
 * or within `skewSec` seconds of expiring.
 */
export function isJwtExpiredOrExpiring(
  token: string,
  nowSec = Math.floor(Date.now() / 1000),
  skewSec = JWT_EXPIRY_SKEW_SECONDS,
): boolean {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return true;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json = atob(padded);
    const payload = JSON.parse(json) as { exp?: unknown };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return true;
    }
    return payload.exp <= nowSec + skewSec;
  } catch {
    return true;
  }
}

export async function resolveCustomerAccessToken(
  access: string | null,
  refresh: string | null,
  rotate: (refreshToken: string) => Promise<TokenPair | null>,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<{
  access: string | null;
  rotated: TokenPair | null;
}> {
  if (access && !isJwtExpiredOrExpiring(access, nowSec)) {
    return { access, rotated: null };
  }
  if (refresh) {
    const rotated = await rotate(refresh);
    return { access: rotated?.access ?? null, rotated };
  }
  return { access: null, rotated: null };
}

export async function getValidCustomerToken(): Promise<{
  access: string | null;
  rotated: TokenPair | null;
}> {
  const jar = await cookies();
  const access = jar.get(CUSTOMER_ACCESS_COOKIE)?.value ?? null;
  const refresh = jar.get(CUSTOMER_REFRESH_COOKIE)?.value ?? null;
  return resolveCustomerAccessToken(access, refresh, rotateCustomerOnce);
}

export function forbiddenCustomerResponse(): NextResponse {
  return NextResponse.json(
    { error: { message: "Forbidden" } },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}

export async function forwardCustomerResponse(
  response: Response,
  rotated: TokenPair | null,
  options: { clearOn401?: boolean } = {},
): Promise<NextResponse> {
  const clearOn401 = options.clearOn401 !== false;
  const contentType = response.headers.get("content-type") ?? "application/json";
  const bodyless =
    response.status === 204 || response.status === 205 || response.status === 304;
  const payload = bodyless ? null : await response.arrayBuffer();

  const result = new NextResponse(payload, {
    status: response.status,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    },
  });

  if (rotated && response.status !== 401) {
    applyCustomerPair(result, rotated);
  } else if (response.status === 401 && clearOn401) {
    clearCustomerCookies(result);
  }

  return result;
}

export async function proxyCustomerRequest(
  path: string,
  options: {
    method?: string;
    body?: BodyInit | null;
    headers?: Record<string, string>;
  } = {},
): Promise<{ response: Response; rotated: TokenPair | null }> {
  let { access, rotated } = await getValidCustomerToken();
  const jar = await cookies();
  const refresh = jar.get(CUSTOMER_REFRESH_COOKIE)?.value ?? null;

  const extraHeaders = options.headers ?? {};
  const hasExplicitContentType = Object.keys(extraHeaders).some(
    (key) => key.toLowerCase() === "content-type",
  );
  const shouldDefaultJson =
    typeof options.body === "string" && options.body.length > 0 && !hasExplicitContentType;

  const makeRequest = (token: string | null) => {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    if (shouldDefaultJson) {
      headers.set("Content-Type", "application/json");
    }
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return fetch(`${API}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body ?? undefined,
      cache: "no-store",
    });
  };

  let res = await makeRequest(access);

  if (res.status === 401 && refresh && !rotated) {
    rotated = await rotateCustomerOnce(refresh);
    if (rotated) {
      access = rotated.access;
      res = await makeRequest(access);
    }
  }

  return { response: res, rotated };
}

export async function proxyGuestFallbackRequest(
  path: string,
  options: {
    method?: string;
    body?: BodyInit | null;
    headers?: Record<string, string>;
  } = {},
): Promise<Response> {
  const extraHeaders = options.headers ?? {};
  const hasExplicitContentType = Object.keys(extraHeaders).some(
    (key) => key.toLowerCase() === "content-type",
  );
  const shouldDefaultJson =
    typeof options.body === "string" && options.body.length > 0 && !hasExplicitContentType;
  const headers = new Headers();
  headers.set("Accept", "application/json");
  if (shouldDefaultJson) {
    headers.set("Content-Type", "application/json");
  }
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers.set(key, value);
  }
  return fetch(`${API}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body ?? undefined,
    cache: "no-store",
  });
}
