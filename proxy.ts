import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/cookies";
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

function isEdgeCacheablePublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/products") return true;
  if (pathname.startsWith("/products/")) return true;
  return false;
}

function hasAnyAuthCookie(request: NextRequest): boolean {
  return AUTH_COOKIES.some((name) => request.cookies.has(name));
}

function sanitizedFbclid(request: NextRequest): string | null {
  const raw = request.nextUrl.searchParams.get("fbclid")?.trim();
  if (!raw || !FBCLID_RE.test(raw)) return null;
  return raw;
}

function nextWithPath(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-implesia-path", request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers } });

  const fbclid = request.method === "GET" ? sanitizedFbclid(request) : null;
  if (fbclid) {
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
    return response;
  }

  if (
    request.method === "GET" &&
    isEdgeCacheablePublicPath(request.nextUrl.pathname) &&
    !hasAnyAuthCookie(request)
  ) {
    response.headers.set("Cache-Control", EDGE_CACHE_CONTROL);
    response.headers.set("Vary", "Accept-Encoding");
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
