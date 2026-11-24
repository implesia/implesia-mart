/**
 * Storefront checkout bot check. The site key is public. The secret stays on
 * the API, which verifies `turnstile_token` with Siteverify.
 *
 * Read with a dynamic lookup so a Workers runtime variable is not frozen at
 * build time (same reason as the analytics ids).
 */

export const TURNSTILE_TOKEN_FIELD = "turnstile_token";

export const TURNSTILE_SITE_KEY_ENV = "NEXT_PUBLIC_TURNSTILE_SITE_KEY";

export const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const CHECKOUT_TURNSTILE_ACTION = "checkout";

/** Flexible widgets are at least 300px wide. Narrower slots use compact. */
export const TURNSTILE_FLEXIBLE_MIN_PX = 300;

export function readTurnstileSiteKey(
  env: Record<string, string | undefined> = process.env,
): string {
  const value = env[TURNSTILE_SITE_KEY_ENV];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Merge onto the order-create JSON. No token (unset site key, or not issued
 * yet) adds nothing, so older APIs and local/dev keep the previous body.
 */
export function turnstileRequestFields(
  token: string | null | undefined,
): Record<string, string> {
  const value = typeof token === "string" ? token.trim() : "";
  if (!value) return {};
  return { [TURNSTILE_TOKEN_FIELD]: value };
}

export function turnstileWidgetSize(
  containerWidth: number,
): "flexible" | "compact" {
  if (
    !Number.isFinite(containerWidth) ||
    containerWidth <= 0 ||
    containerWidth >= TURNSTILE_FLEXIBLE_MIN_PX
  ) {
    return "flexible";
  }
  return "compact";
}

export function checkoutTurnstileOptions(input: {
  siteKey: string;
  containerWidth: number;
}) {
  return {
    sitekey: input.siteKey,
    action: CHECKOUT_TURNSTILE_ACTION,
    theme: "light" as const,
    appearance: "interaction-only" as const,
    size: turnstileWidgetSize(input.containerWidth),
    "refresh-expired": "manual" as const,
  };
}

/**
 * A token is single-use. After a failed create or an expiry, drop it and
 * reset the widget that issued it. No widget means there is nothing to reset.
 */
export function turnstileAfterFailure(widgetId: string | null | undefined): {
  token: "";
  resetWidgetId: string | null;
} {
  const id = typeof widgetId === "string" && widgetId.trim() ? widgetId : null;
  return { token: "", resetWidgetId: id };
}
