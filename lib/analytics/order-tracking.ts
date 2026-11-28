/**
 * Browser signals the order request & funnel CAPI relay forward for Meta CAPI.
 * Persists first-party `_fbc` (90 days) and `_fbp` cookies + localStorage fallback.
 */

export type OrderTracking = {
  fbp: string | null;
  fbc: string | null;
  event_source_url: string | null;
};

export const EMPTY_ORDER_TRACKING: OrderTracking = {
  fbp: null,
  fbc: null,
  event_source_url: null,
};

const FBCLID_KEY = "implesia.analytics.fbclid";
const FBC_KEY = "implesia.analytics.fbc";
const FBC_MAX_AGE_SECONDS = 7_776_000; // 90 days
const FBCLID_RE = /^[A-Za-z0-9._-]{4,200}$/;

export function readCookie(cookieHeader: string, name: string): string | null {
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    const raw = part.slice(eq + 1).trim();
    if (!raw) return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

export function sanitizeFbclid(raw: string | null | undefined): string | null {
  const id = raw?.trim();
  if (!id || !FBCLID_RE.test(id)) return null;
  return id;
}

export function fbclidFromUrl(href: string): string | null {
  try {
    return sanitizeFbclid(new URL(href).searchParams.get("fbclid"));
  } catch {
    return null;
  }
}

/** Meta click id: `fb.1.<unix ms>.<fbclid>`. */
export function buildFbc(fbclid: string, nowMs: number): string {
  return `fb.1.${nowMs}.${fbclid}`;
}

/** Meta browser id: `fb.1.<unix ms>.<10-digit random>`. */
export function buildFbp(nowMs: number, randomDigits?: number): string {
  const digits =
    typeof randomDigits === "number"
      ? Math.floor(Math.abs(randomDigits))
      : Math.floor(1_000_000_000 + Math.random() * 9_000_000_000);
  return `fb.1.${nowMs}.${digits}`;
}

export function formatFirstPartyCookie(
  name: "_fbc" | "_fbp",
  value: string,
  secure: boolean,
): string {
  return `${name}=${value}; path=/; max-age=${FBC_MAX_AGE_SECONDS}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function buildOrderTracking(input: {
  cookieHeader?: string | null;
  href?: string | null;
  storedFbclid?: string | null;
  storedFbc?: string | null;
  nowMs: number;
}): OrderTracking {
  const cookies = input.cookieHeader ?? "";
  const fbp = readCookie(cookies, "_fbp");
  const fbcCookie = readCookie(cookies, "_fbc");
  const href = input.href?.trim() || "";
  const fbclid =
    (href ? fbclidFromUrl(href) : null) || sanitizeFbclid(input.storedFbclid) || null;
  const fbc =
    fbcCookie ||
    (fbclid ? buildFbc(fbclid, input.nowMs) : null) ||
    input.storedFbc?.trim() ||
    null;

  let eventSourceUrl: string | null = null;
  if (href) {
    try {
      const url = new URL(href);
      url.hash = "";
      eventSourceUrl = url.toString();
    } catch {
      eventSourceUrl = null;
    }
  }
  return { fbp, fbc, event_source_url: eventSourceUrl };
}

export function rememberFbclid(href: string, storage: Pick<Storage, "setItem">): void {
  const id = fbclidFromUrl(href);
  if (!id) return;
  try {
    storage.setItem(FBCLID_KEY, id);
  } catch {
    /* ignore */
  }
}

function isSecureContext(): boolean {
  return typeof window !== "undefined" && window.location.protocol === "https:";
}

function ensureFbpCookie(): string | null {
  if (typeof document === "undefined") return null;
  const existing = readCookie(document.cookie, "_fbp");
  if (existing) return existing;
  const generated = buildFbp(Date.now());
  try {
    document.cookie = formatFirstPartyCookie("_fbp", generated, isSecureContext());
  } catch {
    /* ignore */
  }
  return generated;
}

export function captureFbclidFromLocation(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  ensureFbpCookie();
  const id = fbclidFromUrl(window.location.href);
  if (!id) return;
  const fbc = buildFbc(id, Date.now());
  try {
    document.cookie = formatFirstPartyCookie("_fbc", fbc, isSecureContext());
  } catch {
    /* ignore */
  }
  try {
    window.localStorage.setItem(FBCLID_KEY, id);
    window.localStorage.setItem(FBC_KEY, fbc);
  } catch {
    /* ignore */
  }
  try {
    window.sessionStorage.setItem(FBCLID_KEY, id);
  } catch {
    /* ignore */
  }
}

export function currentOrderTracking(): OrderTracking {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return EMPTY_ORDER_TRACKING;
  }
  captureFbclidFromLocation();

  let storedFbclid: string | null = null;
  let storedFbc: string | null = null;
  try {
    storedFbc = window.localStorage.getItem(FBC_KEY);
    storedFbclid =
      window.localStorage.getItem(FBCLID_KEY) ||
      window.sessionStorage.getItem(FBCLID_KEY);
  } catch {
    storedFbclid = null;
    storedFbc = null;
  }

  try {
    const tracking = buildOrderTracking({
      cookieHeader: document.cookie,
      href: window.location.href,
      storedFbclid,
      storedFbc,
      nowMs: Date.now(),
    });
    if (!tracking.fbp) {
      tracking.fbp = ensureFbpCookie();
    }
    return tracking;
  } catch {
    return EMPTY_ORDER_TRACKING;
  }
}
