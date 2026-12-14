export const ACCESS_COOKIE = "implesia_access";
export const REFRESH_COOKIE = "implesia_refresh";

const ACCESS_MAX_AGE = 60 * 60;
const REFRESH_MAX_AGE = 14 * 24 * 60 * 60;

export function sessionCookieOptions(secure: boolean, maxAge: number) {
  return {
    httpOnly: true as const,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function accessCookieOptions(secure: boolean) {
  return sessionCookieOptions(secure, ACCESS_MAX_AGE);
}

export function refreshCookieOptions(secure: boolean) {
  return sessionCookieOptions(secure, REFRESH_MAX_AGE);
}

export function clearedCookieOptions(secure: boolean) {
  return sessionCookieOptions(secure, 0);
}

/** Browser fetches from this site send Origin. Cross-site posts do not match Host. */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.method === "GET" || request.method === "HEAD";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Forward client IP and User-Agent headers from BFF routes to the backend so
 * rate limiting, Turnstile verification, and Meta CAPI see the real shopper.
 */
export function forwardClientContextHeaders(
  request: Request,
): Record<string, string> {
  const out: Record<string, string> = {};
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) out["CF-Connecting-IP"] = cfIp;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) out["X-Forwarded-For"] = xff;
  const realIp = request.headers.get("x-real-ip");
  if (realIp) out["X-Real-IP"] = realIp;
  const ua = request.headers.get("user-agent");
  if (ua) out["User-Agent"] = ua;
  return out;
}
