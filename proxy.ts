import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/cookies";
import {
  deriveRequestHost,
  isEdgeCacheableStorefrontPath,
  isKnownMainHost,
  resolveCustomHost,
  rewritePathForCustomHost,
  shouldEdgeCacheCustomHostResponse,
} from "@/lib/dropshipper-storefront/custom-host";
import { HSTS_VALUE, wantsHsts } from "@/lib/hsts";
import { catalogPageRedirect } from "@/lib/mart-api/catalog-page-guard";
import { hasMalformedPercentEncoding } from "@/lib/url-safety";

const AUTH_COOKIES = [
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  "implesia_cust_access",
  "implesia_cust_refresh",
] as const;

const EDGE_CACHE_CONTROL = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
const FBCLID_RE = /^[A-Za-z0-9._-]{4,200}$/;
const FBC_MAX_AGE_SECONDS = 7_776_000; // 90 days

function isEdgeCacheablePublicPath(pathname: string, searchParams: URLSearchParams): boolean {
  if (pathname === "/") return true;
  if (pathname === "/products") return true;
  if (pathname.startsWith("/products/")) return true;
  return isEdgeCacheableStorefrontPath(pathname, searchParams);
}

function hasAnyAuthCookie(request: NextRequest): boolean {
  return AUTH_COOKIES.some((name) => request.cookies.has(name));
}

function sanitizedFbclid(request: NextRequest): string | null {
  const raw = request.nextUrl.searchParams.get("fbclid")?.trim();
  if (!raw || !FBCLID_RE.test(raw)) return null;
  return raw;
}

function attachFbclidCookie(request: NextRequest, response: NextResponse): boolean {
  const fbclid = request.method === "GET" ? sanitizedFbclid(request) : null;
  if (!fbclid) return false;
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  response.cookies.set("_fbc", `fb.1.${Date.now()}.${fbclid}`, {
    path: "/",
    maxAge: FBC_MAX_AGE_SECONDS,
    sameSite: "lax",
    secure: isHttps,
    httpOnly: false,
  });
  return true;
}

function nextWithPath(request: NextRequest, extraHeaders?: Record<string, string>) {
  const headers = new Headers(request.headers);
  headers.set("x-implesia-path", request.nextUrl.pathname);
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  const response = NextResponse.next({ request: { headers } });

  if (attachFbclidCookie(request, response)) {
    return response;
  }

  if (
    request.method === "GET" &&
    isEdgeCacheablePublicPath(request.nextUrl.pathname, request.nextUrl.searchParams) &&
    !hasAnyAuthCookie(request)
  ) {
    response.headers.set("Cache-Control", EDGE_CACHE_CONTROL);
    response.headers.set("Vary", "Accept-Encoding");
  }

  return response;
}

async function routeCustomHost(request: NextRequest, host: string) {
  const { pathname, search } = request.nextUrl;
  const resolved = await resolveCustomHost(host);

  if (!resolved) {
    if (pathname.startsWith("/api/") || pathname === "/api") {
      return nextWithPath(request, { "x-implesia-custom-host": host });
    }
    return new NextResponse(
      "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"/><title>Store Not Found</title></head><body style=\"font-family:system-ui,sans-serif;text-align:center;padding:64px 16px;color:#0f172a\"><h1>404 — Store Not Found</h1><p>This custom domain is not connected to an active storefront.</p></body></html>",
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=30",
        },
      },
    );
  }

  if (resolved.status === "suspended") {
    if (pathname === "/store-moved" || pathname.startsWith("/_next/")) {
      return nextWithPath(request, {
        "x-implesia-custom-host": host,
        "x-implesia-store-slug": resolved.slug,
      });
    }
    const movedUrl = request.nextUrl.clone();
    movedUrl.pathname = "/store-moved";
    movedUrl.search = `?slug=${encodeURIComponent(resolved.slug)}&host=${encodeURIComponent(host)}`;
    return NextResponse.rewrite(movedUrl);
  }

  const customHeaders = {
    "x-implesia-custom-host": host,
    "x-implesia-store-slug": resolved.slug,
  };
  const action = rewritePathForCustomHost(pathname, resolved.slug);
  if (action.kind === "passthrough") {
    return nextWithPath(request, customHeaders);
  }
  if (action.kind === "redirect") {
    const dest = new URL(`${action.target}${search}`, request.url);
    return NextResponse.redirect(dest, 308);
  }

  const reqHeaders = new Headers(request.headers);
  reqHeaders.set("x-implesia-path", pathname);
  reqHeaders.set("x-implesia-custom-host", host);
  reqHeaders.set("x-implesia-store-slug", resolved.slug);
  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = action.target;
  const response = NextResponse.rewrite(rewriteUrl, { request: { headers: reqHeaders } });
  const attachedFbclid = attachFbclidCookie(request, response);
  if (
    shouldEdgeCacheCustomHostResponse({
      method: request.method,
      rewrittenPath: action.target,
      searchParams: request.nextUrl.searchParams,
      hasAuthCookie: hasAnyAuthCookie(request),
      attachedFbclidCookie: attachedFbclid,
    })
  ) {
    response.headers.set("Cache-Control", EDGE_CACHE_CONTROL);
    response.headers.set("Vary", "Accept-Encoding, Host");
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const response = await route(request);
  if (wantsHsts(request.nextUrl, request.headers.get("x-forwarded-proto"))) {
    response.headers.set("Strict-Transport-Security", HSTS_VALUE);
  }
  return response;
}

async function route(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (hasMalformedPercentEncoding(pathname)) {
    return new NextResponse("Bad Request", {
      status: 400,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const incomingHost = deriveRequestHost(request.headers);
  if (incomingHost && !isKnownMainHost(incomingHost)) {
    return routeCustomHost(request, incomingHost);
  }

  if (pathname === "/products" && request.nextUrl.searchParams.has("page")) {
    // A catalog page past the last one gets a real 307 (the page itself, once its
    // loading shell has streamed, could only send a meta refresh).
    const target = await catalogPageRedirect(request.nextUrl);
    if (target) return NextResponse.redirect(new URL(target, request.url), 307);
  }
  if (!pathname.startsWith("/admin") || pathname === "/admin/login") {
    return nextWithPath(request);
  }
  const signedIn =
    request.cookies.has(ACCESS_COOKIE) || request.cookies.has(REFRESH_COOKIE);
  if (signedIn) return nextWithPath(request);
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
