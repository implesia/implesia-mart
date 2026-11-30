import type { Locale, Surface } from "./locale";
import { parseLocale, writeLocaleCookies } from "./locale";

type PreferenceBody = {
  preferred_language?: Locale | null;
  admin_preferred_language?: Locale | null;
};

async function readJson(response: Response): Promise<PreferenceBody | null> {
  if (!response.ok) return null;
  try {
    return (await response.json()) as PreferenceBody;
  } catch {
    return null;
  }
}

export async function syncSavedLanguage(
  surface: Exclude<Surface, "auth">,
  next?: Locale,
): Promise<Locale | null> {
  const path =
    surface === "admin" ? "/api/proxy/api/v1/auth/preferences" : "/api/customer/preferences";
  const field = surface === "admin" ? "admin_preferred_language" : "preferred_language";
  try {
    if (next) {
      const response = await fetch(path, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ [field]: next }),
      });
      const body = await readJson(response);
      const saved = parseLocale(body?.[field]);
      if (saved) writeLocaleCookies(surface, saved);
      return saved;
    }
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const body = await readJson(response);
    return parseLocale(body?.[field]);
  } catch {
    return null;
  }
}
