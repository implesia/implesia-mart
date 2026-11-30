export type Locale = "bn" | "en";
export type Surface = "auth" | "portal" | "admin";

export const COOKIE = {
  last: "im_lang",
  portal: "im_lang_portal",
  admin: "im_lang_admin",
} as const;

const YEAR = 60 * 60 * 24 * 365;

export function defaultLocale(surface: Surface): Locale {
  return surface === "admin" ? "en" : "bn";
}

export function parseLocale(value: string | null | undefined): Locale | null {
  if (value === "bn" || value === "en") return value;
  return null;
}

export function resolveLocale(surface: Surface, cookieValue: string | null | undefined): Locale {
  return parseLocale(cookieValue) ?? defaultLocale(surface);
}

export function cookiesForSwitch(surface: Surface, locale: Locale): { name: string; value: string }[] {
  const last = { name: COOKIE.last, value: locale };
  if (surface === "admin") return [{ name: COOKIE.admin, value: locale }, last];
  if (surface === "portal") return [{ name: COOKIE.portal, value: locale }, last];
  return [last];
}

export function cookieHeader(name: string, value: string): string {
  return `${name}=${value}; Path=/; Max-Age=${YEAR}; SameSite=Lax`;
}

export function writeLocaleCookies(surface: Surface, locale: Locale): void {
  if (typeof document === "undefined") return;
  for (const cookie of cookiesForSwitch(surface, locale)) {
    document.cookie = cookieHeader(cookie.name, cookie.value);
  }
}

/** Money stays in Western digits, with the ৳ sign. */
export function formatMoney(amount: number): string {
  return `৳${new Intl.NumberFormat("en-US").format(amount)}`;
}

/** Localized calendar date. Numbers stay Western digits. */
export function formatDate(value: Date | string, locale: Locale): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
