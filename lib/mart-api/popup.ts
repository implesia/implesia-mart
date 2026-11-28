import { cache } from "react";

import { API_BASE_URL } from "@/lib/mart-api/media-url";
import { MartApiError, authorizedFetch, fileFromSrc } from "@/lib/mart-api/products";

export type PopupPublic = {
  badgeText: string;
  heading: string;
  body: string;
  couponCode: string;
  ctaLabel: string;
  ctaHref: string;
  imageSrc: string;
  imageAlt: string;
  delaySeconds: number;
  minScrollPx: number;
  dismissCooldownHours: number;
  showOnAllPages: boolean;
  version: string;
};

export type PopupAdmin = Omit<PopupPublic, "version"> & {
  isActive: boolean;
  imageNeedsUpload: boolean;
};

type ApiPopup = {
  is_active?: boolean;
  badge_text?: string;
  heading?: string;
  body?: string;
  coupon_code?: string;
  cta_label?: string;
  cta_href?: string;
  image_src?: string;
  image_alt?: string;
  delay_seconds?: number;
  min_scroll_px?: number;
  dismiss_cooldown_hours?: number;
  show_on_all_pages?: boolean;
  version?: string;
  image_needs_upload?: boolean;
};

const ADMIN_URL = "/api/v1/admin/home/popup";

function clampInt(value: number | undefined, min: number, max: number, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function toPublic(body: ApiPopup): PopupPublic {
  return {
    badgeText: body.badge_text ?? "",
    heading: body.heading ?? "",
    body: body.body ?? "",
    couponCode: body.coupon_code ?? "",
    ctaLabel: body.cta_label ?? "",
    ctaHref: body.cta_href ?? "",
    imageSrc: body.image_src ?? "",
    imageAlt: body.image_alt ?? "",
    delaySeconds: clampInt(body.delay_seconds, 0, 60, 4),
    minScrollPx: clampInt(body.min_scroll_px, 0, 2000, 150),
    dismissCooldownHours: clampInt(body.dismiss_cooldown_hours, 0, 720, 24),
    showOnAllPages: body.show_on_all_pages !== false,
    version: body.version ?? "1",
  };
}

function toAdmin(body: ApiPopup): PopupAdmin {
  const pub = toPublic(body);
  return {
    isActive: body.is_active === true,
    badgeText: pub.badgeText,
    heading: pub.heading,
    body: pub.body,
    couponCode: pub.couponCode,
    ctaLabel: pub.ctaLabel,
    ctaHref: pub.ctaHref,
    imageSrc: pub.imageSrc,
    imageAlt: pub.imageAlt,
    delaySeconds: pub.delaySeconds,
    minScrollPx: pub.minScrollPx,
    dismissCooldownHours: pub.dismissCooldownHours,
    showOnAllPages: pub.showOnAllPages,
    imageNeedsUpload: body.image_needs_upload === true,
  };
}

async function readError(response: Response, fallback: string) {
  try {
    const parsed = (await response.json()) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    /* non-JSON response */
  }
  if (response.status === 401) return "Sign in again to edit the popup.";
  return fallback;
}

/** Active storefront popup config, or null when disabled/unavailable. */
export const listPublicPopup = cache(async (): Promise<PopupPublic | null> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/home/popup`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as ApiPopup | null;
    return body ? toPublic(body) : null;
  } catch {
    return null;
  }
});

export async function getAdminPopup(): Promise<PopupAdmin> {
  const response = await authorizedFetch(ADMIN_URL);
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not load popup settings."));
  }
  return toAdmin((await response.json()) as ApiPopup);
}

export async function uploadPopupImage(src: string): Promise<string> {
  const file = await fileFromSrc(src, "popup");
  const form = new FormData();
  form.append("image", file);
  const response = await authorizedFetch(`${ADMIN_URL}/image`, { method: "POST", body: form });
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not upload the popup image."));
  }
  const body = (await response.json()) as { url?: string };
  if (!body.url) throw new MartApiError("Could not upload the popup image.");
  return body.url;
}

export async function saveAdminPopup(draft: PopupAdmin): Promise<PopupAdmin> {
  const imageSrc = draft.imageSrc.startsWith("blob:")
    ? await uploadPopupImage(draft.imageSrc)
    : draft.imageSrc;
  const response = await authorizedFetch(ADMIN_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      is_active: draft.isActive,
      badge_text: draft.badgeText,
      heading: draft.heading,
      body: draft.body,
      coupon_code: draft.couponCode,
      cta_label: draft.ctaLabel,
      cta_href: draft.ctaHref,
      image_src: imageSrc,
      image_alt: draft.imageAlt,
      delay_seconds: clampInt(draft.delaySeconds, 0, 60, 4),
      min_scroll_px: clampInt(draft.minScrollPx, 0, 2000, 150),
      dismiss_cooldown_hours: clampInt(draft.dismissCooldownHours, 0, 720, 24),
      show_on_all_pages: draft.showOnAllPages,
    }),
  });
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not save popup settings."));
  }
  return toAdmin((await response.json()) as ApiPopup);
}
