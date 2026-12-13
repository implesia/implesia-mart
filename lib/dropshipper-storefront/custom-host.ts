/**
 * Phase 14: Custom domain host resolution & Worker/proxy routing helpers.
 */

import { MART_API_URL } from "@/lib/mart-api/products";

export type CustomHostLookupResult = {
  host: string;
  slug: string;
  status: "active" | "suspended";
  fallback_path: string;
};

type CacheEntry = {
  expiresAt: number;
  value: CustomHostLookupResult | null;
};

const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 500;
const hostCache = new Map<string, CacheEntry>();

const DEFAULT_MAIN_HOSTS = [
  "localhost",
  "127.0.0.1",
  "::1",
  "implesia.com",
  "www.implesia.com",
  "implesiamart.com",
  "www.implesiamart.com",
  "implesiamart.com.bd",
  "www.implesiamart.com.bd",
];

const DEFAULT_MAIN_SUFFIXES = [
  ".implesiamart.com",
  ".implesia.com",
  ".workers.dev",
  ".pages.dev",
  ".vercel.app",
];

export function normalizeRequestHost(rawHost: string | null | undefined): string {
  if (!rawHost) return "";
  const first = rawHost.split(",")[0]?.trim() ?? "";
  if (!first) return "";
  // Strip IPv6 brackets or :port
  const withoutPort = first.startsWith("[")
    ? first.replace(/\]:\d+$/, "]")
    : first.split(":")[0] ?? "";
  return withoutPort.trim().toLowerCase().replace(/\.+$/, "");
}

export function isKnownMainHost(rawHost: string | null | undefined): boolean {
  const host = normalizeRequestHost(rawHost);
  if (!host) return true;

  if (DEFAULT_MAIN_HOSTS.includes(host)) return true;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      const siteHost = new URL(siteUrl).hostname.toLowerCase();
      if (host === siteHost || host === `www.${siteHost}`) return true;
    } catch {
      /* ignore malformed env */
    }
  }

  const extraHosts = (process.env.CUSTOM_DOMAIN_MAIN_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (extraHosts.includes(host)) return true;

  if (DEFAULT_MAIN_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return true;
  }

  return false;
}

/**
 * Derive the authoritative request host from `Host` header only (B-11).
 * Client-supplied `X-Forwarded-Host` is ignored so spoofed headers cannot route
 * or poison custom-domain resolution.
 */
export function deriveRequestHost(headers: { get(name: string): string | null }): string {
  return normalizeRequestHost(headers.get("host"));
}

export function clearCustomHostCache(): void {
  hostCache.clear();
}

export async function resolveCustomHost(
  rawHost: string,
  fetcher: typeof fetch = fetch,
): Promise<CustomHostLookupResult | null> {
  const host = normalizeRequestHost(rawHost);
  if (!host) return null;

  const now = Date.now();
  const cached = hostCache.get(host);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  try {
    const url = `${MART_API_URL}/api/v1/public/stores/resolve-host?host=${encodeURIComponent(host)}`;
    const res = await fetcher(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    let value: CustomHostLookupResult | null = null;
    if (res.ok) {
      const data = (await res.json()) as Partial<CustomHostLookupResult>;
      if (
        typeof data.slug === "string" &&
        data.slug &&
        (data.status === "active" || data.status === "suspended")
      ) {
        value = {
          host: typeof data.host === "string" ? data.host : host,
          slug: data.slug,
          status: data.status,
          fallback_path:
            typeof data.fallback_path === "string"
              ? data.fallback_path
              : `/s/${data.slug}`,
        };
      }
    }

    if (hostCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = hostCache.keys().next().value;
      if (oldestKey) hostCache.delete(oldestKey);
    }
    hostCache.set(host, { expiresAt: now + CACHE_TTL_MS, value });
    return value;
  } catch {
    return null;
  }
}

export type CustomHostRouteAction =
  | { kind: "passthrough"; target: string }
  | { kind: "rewrite"; target: string }
  | { kind: "redirect"; target: string };

export function rewritePathForCustomHost(
  pathname: string,
  slug: string,
): CustomHostRouteAction {
  if (
    pathname.startsWith("/api/") ||
    pathname === "/api" ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/store-moved"
  ) {
    return { kind: "passthrough", target: pathname };
  }

  const slugPrefix = `/s/${slug}`;
  if (pathname.toLowerCase() === slugPrefix.toLowerCase()) {
    return { kind: "redirect", target: "/" };
  }
  if (pathname.toLowerCase().startsWith(`${slugPrefix.toLowerCase()}/`)) {
    const rest = pathname.slice(slugPrefix.length);
    return { kind: "redirect", target: rest || "/" };
  }

  if (pathname === "/" || pathname === "") {
    return { kind: "rewrite", target: `/s/${slug}` };
  }

  return { kind: "rewrite", target: `/s/${slug}${pathname}` };
}

export function buildStoreCanonicalUrl(
  slug: string,
  primaryCustomDomain: string | null | undefined,
  activeCustomHost: string | null | undefined,
  fallbackBaseUrl: string,
  subpath = "",
): string {
  const cleanSubpath = subpath && subpath !== "/" ? (subpath.startsWith("/") ? subpath : `/${subpath}`) : "";
  const chosenHost = (primaryCustomDomain || activeCustomHost || "").trim().toLowerCase();
  if (chosenHost) {
    return `https://${chosenHost}${cleanSubpath}`;
  }
  return `${fallbackBaseUrl.replace(/\/+$/, "")}/s/${slug}${cleanSubpath}`;
}

export function extractStoreSubpath(slug: string, rawPath: string | null): string {
  if (!rawPath) return "";
  const prefix = `/s/${slug}`;
  if (rawPath.toLowerCase().startsWith(prefix.toLowerCase())) {
    const rest = rawPath.slice(prefix.length);
    if (!rest || rest === "/") return "";
    if (rest.startsWith("/")) return rest;
  }
  return "";
}

const NON_CACHEABLE_STORE_SEGMENTS = new Set([
  "checkout",
  "order-status",
  "warranty-claim",
  "cart",
]);

/**
 * Returns true only for public, non-personalized storefront pages safe to edge-cache.
 * Never caches checkout, order-status, warranty-claim, draft previews, or tokenized URLs.
 */
export function isEdgeCacheableStorefrontPath(
  pathname: string,
  searchParams?: URLSearchParams,
): boolean {
  if (searchParams && (searchParams.has("token") || searchParams.has("preview"))) {
    return false;
  }
  const match = /^\/s\/[^/]+(?:\/(.*))?$/i.exec(pathname);
  if (!match) return false;
  const rest = (match[1] ?? "").replace(/\/+$/, "");
  if (!rest) return true;
  const firstSegment = rest.split("/")[0]?.toLowerCase() ?? "";
  if (NON_CACHEABLE_STORE_SEGMENTS.has(firstSegment)) {
    return false;
  }
  return (
    firstSegment === "products" ||
    firstSegment === "p" ||
    firstSegment === "about" ||
    firstSegment === "faqs" ||
    firstSegment === "policies" ||
    firstSegment === "contact"
  );
}

export type ResolvedStoreRouting = {
  canonicalSlug: string;
  redirectSlug: string | null;
  primaryCustomDomain: string | null;
};

const STORE_ROUTING_TTL_MS = 60_000;
export const STORE_ROUTING_MAX_ENTRIES = 1_000;
const storeRoutingCache = new Map<
  string,
  { value: ResolvedStoreRouting | null; expiresAt: number }
>();

export function clearStoreRoutingCache(): void {
  storeRoutingCache.clear();
}

export function getStoreRoutingCacheSize(): number {
  return storeRoutingCache.size;
}

function setStoreRoutingCache(
  key: string,
  value: ResolvedStoreRouting | null,
  now: number,
): void {
  // Opportunistically prune expired entries on write (G3)
  for (const [k, entry] of storeRoutingCache) {
    if (entry.expiresAt <= now) {
      storeRoutingCache.delete(k);
    }
  }
  // Re-insert on update so Map insertion order tracks recency
  storeRoutingCache.delete(key);
  while (storeRoutingCache.size >= STORE_ROUTING_MAX_ENTRIES) {
    const oldestKey = storeRoutingCache.keys().next().value;
    if (oldestKey === undefined) break;
    storeRoutingCache.delete(oldestKey);
  }
  storeRoutingCache.set(key, { value, expiresAt: now + STORE_ROUTING_TTL_MS });
}

/**
 * S3 / F2 / F5 / G3: Lightweight 60s cached lookup calling `GET /api/v1/public/stores/{slug}/routing`
 * in proxy.ts before the Workers Cache stage. Negative-caches 404 responses for 60s and caps
 * total in-memory entries at 1000 (oldest-first eviction + opportunistic expiry pruning).
 */
export async function resolveStoreRouting(
  slug: string,
  fetchImpl: typeof fetch = fetch,
  nowMs?: number,
): Promise<ResolvedStoreRouting | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;
  const now = nowMs ?? Date.now();
  const hit = storeRoutingCache.get(normalized);
  if (hit) {
    if (hit.expiresAt > now) {
      return hit.value;
    }
    storeRoutingCache.delete(normalized);
  }
  const apiBase = (
    process.env.NEXT_PUBLIC_MART_API_URL || "https://mart-api.implesia.com"
  ).replace(/\/+$/, "");
  try {
    const res = await fetchImpl(
      `${apiBase}/api/v1/public/stores/${encodeURIComponent(normalized)}/routing`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(2_500),
      },
    );
    if (res.status === 404) {
      setStoreRoutingCache(normalized, null, now);
      return null;
    }
    if (!res.ok) {
      return null;
    }
    const body = (await res.json()) as {
      canonical_slug?: string | null;
      redirect_slug?: string | null;
      primary_custom_domain?: string | null;
    };
    const canonicalSlug = (body.canonical_slug || normalized).trim().toLowerCase();
    const rawRedirect =
      typeof body.redirect_slug === "string" && body.redirect_slug.trim()
        ? body.redirect_slug.trim().toLowerCase()
        : null;
    const domain =
      typeof body.primary_custom_domain === "string" && body.primary_custom_domain.trim()
        ? body.primary_custom_domain.trim().toLowerCase()
        : null;
    const value: ResolvedStoreRouting = {
      canonicalSlug,
      redirectSlug: rawRedirect && rawRedirect !== normalized ? rawRedirect : null,
      primaryCustomDomain: domain,
    };
    setStoreRoutingCache(normalized, value, now);
    return value;
  } catch {
    return null;
  }
}

/**
 * S3 / F5: Compute a single-hop 308 redirect target for main-host `/s/<slug>` requests
 * with loop protection (never redirects to the same slug or same path).
 */
export function computeMainHostStoreRedirect(input: {
  slug: string;
  pathname: string;
  search: string;
  routing: ResolvedStoreRouting | null;
}): string | null {
  const { slug, pathname, search, routing } = input;
  if (!routing) return null;

  const suffix = extractStoreSubpath(slug, pathname);
  if (routing.primaryCustomDomain) {
    return `https://${routing.primaryCustomDomain}${suffix || "/"}${search}`;
  }
  if (routing.redirectSlug) {
    const currentNorm = slug.trim().toLowerCase();
    const targetNorm = routing.redirectSlug.trim().toLowerCase();
    if (!targetNorm || targetNorm === currentNorm) return null;
    const nextPathname = `/s/${targetNorm}${suffix}`;
    if (nextPathname.toLowerCase() === pathname.toLowerCase()) return null;
    return `${nextPathname}${search}`;
  }
  return null;
}
