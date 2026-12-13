import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  parsePermissionsMap,
  type ModulePermissionsMap,
  type StaffRole,
} from "@/lib/admin/staff-role";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  accessCookieOptions,
  clearedCookieOptions,
  isSameOrigin,
  refreshCookieOptions,
} from "@/lib/auth/cookies";
import {
  exchangeRefreshToken,
  shareRefresh,
  type TokenPair,
} from "@/lib/auth/refresh";
import { buildPublicWsUrl } from "@/lib/realtime/ws-url";

const API = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";

const refreshJobs = new Map<string, Promise<TokenPair | null>>();

function secureCookie() {
  return process.env.NODE_ENV === "production";
}

function applyPair(response: NextResponse, pair: TokenPair) {
  const secure = secureCookie();
  response.cookies.set(ACCESS_COOKIE, pair.access, accessCookieOptions(secure));
  response.cookies.set(REFRESH_COOKIE, pair.refresh, refreshCookieOptions(secure));
}

export function clearSessionCookies(response: NextResponse) {
  const options = clearedCookieOptions(secureCookie());
  response.cookies.set(ACCESS_COOKIE, "", options);
  response.cookies.set(REFRESH_COOKIE, "", options);
}

function rotate(refreshToken: string) {
  return exchangeRefreshToken(
    refreshToken,
    (url, init) => fetch(url, { ...init, cache: "no-store" }),
    API,
  );
}

function rotateOnce(refreshToken: string) {
  return shareRefresh(refreshJobs, refreshToken, () => rotate(refreshToken));
}

type SignedInAccount = {
  email: string;
  role: StaffRole;
  permissions: ModulePermissionsMap;
};

type AccountReadResult =
  | { status: "ok"; account: SignedInAccount }
  | { status: "unauthorized" }
  | { status: "forbidden" }
  | { status: "transient_error" };

function parseStaffRole(role: unknown, adminAccess?: unknown): StaffRole | null {
  if (typeof role !== "string") return null;
  const normalized = role.trim().toLowerCase();
  if (!normalized || normalized === "customer") return null;
  if (adminAccess === false) return null;
  return normalized;
}

async function inspectAccount(access: string): Promise<AccountReadResult> {
  try {
    const response = await fetch(`${API}/api/v1/auth/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${access}` },
      cache: "no-store",
    });
    if (response.status === 401) return { status: "unauthorized" };
    if (response.status === 403) return { status: "forbidden" };
    if (!response.ok) return { status: "transient_error" };
    const body = (await response.json()) as {
      email?: string;
      role?: string;
      admin_access?: boolean;
      permissions?: unknown;
    };
    const email = body.email?.trim();
    const role = parseStaffRole(body.role, body.admin_access);
    if (!email || !role) return { status: "forbidden" };
    const permissions = parsePermissionsMap(body.permissions);
    return { status: "ok", account: { email, role, permissions } };
  } catch {
    return { status: "transient_error" };
  }
}

async function readAccount(access: string): Promise<SignedInAccount | null> {
  const result = await inspectAccount(access);
  return result.status === "ok" ? result.account : null;
}

export async function loginWithPassword(email: string, password: string) {
  let response: Response;
  try {
    response = await fetch(`${API}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: { message: "Could not reach the API." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!response.ok) {
    const text = await response.text();
    return new NextResponse(text || "{}", {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  }
  const body = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
  };
  if (!body.access_token || !body.refresh_token) {
    return NextResponse.json(
      { error: { message: "Sign in failed." } },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
  const pair = { access: body.access_token, refresh: body.refresh_token };
  const account = await readAccount(pair.access);
  if (!account) {
    await revokeRefreshToken(pair.refresh);
    const forbidden = NextResponse.json(
      { error: { message: "Admin access is restricted to staff accounts." } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
    clearSessionCookies(forbidden);
    return forbidden;
  }
  const result = NextResponse.json(
    { email: account.email, role: account.role, permissions: account.permissions },
    { headers: { "Cache-Control": "no-store" } },
  );
  applyPair(result, pair);
  return result;
}

async function revokeRefreshToken(refresh: string) {
  try {
    const response = await fetch(`${API}/api/v1/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
      cache: "no-store",
    });
    return response.ok || response.status === 401;
  } catch {
    return false;
  }
}

export async function logoutSession(request: Request) {
  const jar = await cookies();
  const tokens = new Set<string>();
  const cookieRefresh = jar.get(REFRESH_COOKIE)?.value;
  if (cookieRefresh) tokens.add(cookieRefresh);
  try {
    const body = (await request.json()) as { refresh_token?: unknown };
    if (typeof body.refresh_token === "string" && body.refresh_token.trim()) {
      tokens.add(body.refresh_token.trim());
    }
  } catch {
    /* A normal logout posts no body. The refresh cookie is enough. */
  }

  for (const token of tokens) {
    const revoked = await revokeRefreshToken(token);
    if (!revoked) {
      return NextResponse.json(
        {
          error: {
            message: "Sign out did not finish. You are still signed in.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  // Also revoke any active customer/dropshipper storefront session (best-effort)
  // and clear both admin and customer cookies on sign-out.
  const customerRefresh = jar.get("implesia_cust_refresh")?.value;
  if (customerRefresh) {
    try {
      await fetch(`${API}/api/v1/customer/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: customerRefresh }),
        cache: "no-store",
      });
    } catch {
      /* Best-effort customer token revocation; cookies are still cleared below. */
    }
  }

  const result = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  clearSessionCookies(result);
  const { clearCustomerCookies } = await import("./customer-bff");
  clearCustomerCookies(result);
  return result;
}

export async function sessionResponse() {
  const jar = await cookies();
  let access = jar.get(ACCESS_COOKIE)?.value;
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  let rotated: TokenPair | null = null;
  if (!access && refresh) {
    rotated = await rotateOnce(refresh);
    access = rotated?.access;
  }
  let check: AccountReadResult = access
    ? await inspectAccount(access)
    : { status: "unauthorized" };
  if (check.status === "unauthorized" && refresh && !rotated) {
    rotated = await rotateOnce(refresh);
    check = rotated ? await inspectAccount(rotated.access) : { status: "unauthorized" };
  }
  if (check.status === "transient_error") {
    return NextResponse.json(
      { error: { message: "Session check temporarily unavailable." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (check.status !== "ok") {
    const status = check.status === "forbidden" ? 403 : 401;
    const message =
      check.status === "forbidden"
        ? "Admin access is restricted to staff accounts."
        : "Sign in again.";
    const missing = NextResponse.json(
      { error: { message } },
      { status, headers: { "Cache-Control": "no-store" } },
    );
    clearSessionCookies(missing);
    return missing;
  }
  const result = NextResponse.json(
    {
      email: check.account.email,
      role: check.account.role,
      permissions: check.account.permissions,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (rotated) applyPair(result, rotated);
  return result;
}

const HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-length",
  "host",
  "cookie",
  "authorization",
]);

function allowedAdminPath(path: string) {
  return (
    path.startsWith("api/v1/admin/") ||
    path === "api/v1/users" ||
    path.startsWith("api/v1/users/") ||
    path === "api/v1/auth/me" ||
    path === "api/v1/auth/preferences" ||
    path === "api/v1/auth/change-password" ||
    path === "api/v1/auth/push/subscribe"
  );
}

function errorMessage(bytes: ArrayBuffer) {
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes)) as {
      error?: { message?: string };
    };
    return body.error?.message ?? "";
  } catch {
    return "";
  }
}

export async function proxyAdmin(request: Request, path: string) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { message: "Forbidden" } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!allowedAdminPath(path)) {
    return NextResponse.json(
      { error: { message: "Not found" } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  const method = request.method;
  const body =
    method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  const search = new URL(request.url).search;

  async function send(token: string | undefined) {
    const headers = new Headers();
    request.headers.forEach((value, key) => {
      if (!HOP_HEADERS.has(key.toLowerCase())) headers.set(key, value);
    });
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${API}/${path}${search}`, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  }

  let rotated: TokenPair | null = null;
  let upstream: Response;
  try {
    upstream = await send(access);
  } catch {
    return NextResponse.json(
      { error: { message: "Could not reach the API." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const passwordChange = path === "api/v1/auth/change-password";
  if (upstream.status === 401 && refresh && !passwordChange) {
    rotated = await rotateOnce(refresh);
    if (rotated) {
      try {
        upstream = await send(rotated.access);
      } catch {
        const transient = NextResponse.json(
          { error: { message: "Could not reach the API." } },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
        applyPair(transient, rotated);
        return transient;
      }
    }
  }

  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("cache-control", "no-store");
  const payload = await upstream.arrayBuffer();

  // A wrong current password is also 401. Refreshing it would sign the user out.
  if (passwordChange && upstream.status === 401) {
    const invalidToken = errorMessage(payload) === "Could not validate credentials";
    if (invalidToken && refresh && !rotated) {
      rotated = await rotateOnce(refresh);
      if (rotated) {
        upstream = await send(rotated.access);
        const retried = await upstream.arrayBuffer();
        const retryType = upstream.headers.get("content-type");
        const retryHeaders = new Headers();
        if (retryType) retryHeaders.set("content-type", retryType);
        retryHeaders.set("cache-control", "no-store");
        const retriedResult = new NextResponse(retried, {
          status: upstream.status,
          headers: retryHeaders,
        });
        if (upstream.status === 401 && errorMessage(retried) === "Could not validate credentials") {
          clearSessionCookies(retriedResult);
        } else {
          applyPair(retriedResult, rotated);
        }
        return retriedResult;
      }
    }
    const rejected = new NextResponse(payload, { status: 401, headers });
    if (invalidToken) clearSessionCookies(rejected);
    return rejected;
  }

  // 204/205/304 must not carry a body, or the Response constructor throws and
  // a successful delete reaches the browser as a 500.
  const bodyless = upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
  const result = new NextResponse(bodyless ? null : payload, {
    status: upstream.status,
    headers,
  });
  if (rotated) applyPair(result, rotated);
  else if (upstream.status === 401) clearSessionCookies(result);
  return result;
}

export async function issueAdminWsTicket(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { message: "Forbidden" } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const jar = await cookies();
  let access = jar.get(ACCESS_COOKIE)?.value;
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  let rotated: TokenPair | null = null;

  if (!access && refresh) {
    rotated = await rotateOnce(refresh);
    access = rotated?.access;
  }

  if (!access) {
    const unauthorized = NextResponse.json(
      { error: { message: "Sign in again." } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
    clearSessionCookies(unauthorized);
    return unauthorized;
  }

  const requestTicket = (token: string) =>
    fetch(`${API}/api/v1/auth/ws-ticket`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

  let upstream: Response;
  try {
    upstream = await requestTicket(access);
  } catch {
    return NextResponse.json(
      { error: { message: "Could not reach the API." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (upstream.status === 401 && refresh && !rotated) {
    rotated = await rotateOnce(refresh);
    if (rotated) {
      try {
        upstream = await requestTicket(rotated.access);
      } catch {
        const transient = NextResponse.json(
          { error: { message: "Could not reach the API." } },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
        applyPair(transient, rotated);
        return transient;
      }
    }
  }

  if (!upstream.ok) {
    const text = await upstream.text();
    const errorRes = new NextResponse(text || "{}", {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
    if (upstream.status === 401) clearSessionCookies(errorRes);
    else if (rotated) applyPair(errorRes, rotated);
    return errorRes;
  }

  const data = (await upstream.json()) as {
    ticket: string;
    expires_in?: number;
    scope?: string;
    channels?: string[];
  };
  const wsUrl = buildPublicWsUrl(API, process.env.NEXT_PUBLIC_WS_URL);
  const result = NextResponse.json(
    {
      ticket: data.ticket,
      expiresIn: data.expires_in ?? 30,
      scope: data.scope ?? "admin",
      channels: Array.isArray(data.channels) ? data.channels : [],
      wsUrl,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (rotated) applyPair(result, rotated);
  return result;
}
