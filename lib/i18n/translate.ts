import type { Locale } from "./locale";
import { bn, en, type Messages } from "./messages";
import { phraseBn, phraseEn } from "./phrases";

const dictionaries: Record<Locale, Messages> = { en, bn: bn satisfies Messages };

export function flattenKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return prefix ? [prefix] : [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    if (child !== null && typeof child === "object") return flattenKeys(child, next);
    return [next];
  });
}

function lookup(tree: unknown, key: string): string | undefined {
  let current: unknown = tree;
  for (const part of key.split(".")) {
    if (!current || typeof current !== "object" || !(part in current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

export function translate(locale: Locale, key: string): string {
  const primary = lookup(dictionaries[locale], key);
  if (primary !== undefined) return primary;
  if (process.env.NODE_ENV !== "production") {
    console.warn(`[i18n] missing ${locale} key "${key}", using English`);
  }
  return lookup(dictionaries.en, key) ?? key.split(".").at(-1) ?? key;
}

/** Translate a whole source sentence. English sources stay identical in English. */
export function phrase(locale: Locale, src: string): string {
  const table = locale === "bn" ? phraseBn : phraseEn;
  const hit = table[src];
  if (hit !== undefined) return hit;
  if (locale !== "en" && process.env.NODE_ENV !== "production") {
    console.warn(`[i18n] missing ${locale} phrase, using English`);
  }
  return phraseEn[src] ?? src;
}

export function errorText(locale: Locale, code: string | null | undefined, fallback?: string): string {
  if (code) {
    const key = `errors.${code}`;
    const translated = lookup(dictionaries[locale], key);
    if (translated) return translated;
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[i18n] missing ${locale} key "${key}", using English`);
    }
    const english = lookup(dictionaries.en, key);
    if (english) return english;
  }
  return fallback || translate(locale, "errors.generic");
}
