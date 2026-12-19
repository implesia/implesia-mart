export type StoreSeoTrackingInput = {
  seoTitle: string;
  seoDescription: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
  metaPixelId: string;
  metaCapiToken: string;
  metaTestEventCode: string;
  gtmId: string;
  ga4MeasurementId: string;
  tiktokPixelId: string;
  allowCapiGtm: boolean;
};

export type StoreSeoValidationErrors = Partial<Record<keyof StoreSeoTrackingInput, string>>;

// Exact mirrors of backend app/schemas/dropshipper_store.py patterns
const META_PIXEL_RE = /^\d{10,20}$/;
const GTM_RE = /^GTM-[A-Z0-9]{4,16}$/;
const GA4_RE = /^G-[A-Z0-9]{6,16}$/;
const TIKTOK_RE = /^[A-Z0-9]{8,32}$/;
const SITE_VERIFICATION_RE = /^[A-Za-z0-9._-]{8,120}$/;
const TEST_CODE_RE = /^[A-Za-z0-9_-]{4,64}$/;

export const SEO_TITLE_MAX_LEN = 120;
export const SEO_DESCRIPTION_MAX_LEN = 320;

export function validateStoreSeoTracking(
  input: StoreSeoTrackingInput,
  locale: "bn" | "en",
): StoreSeoValidationErrors {
  const isBn = locale === "bn";
  const errors: StoreSeoValidationErrors = {};

  if (input.seoTitle.trim().length > SEO_TITLE_MAX_LEN) {
    errors.seoTitle = isBn
      ? `SEO টাইটেল সর্বোচ্চ ${SEO_TITLE_MAX_LEN} অক্ষরের হতে হবে।`
      : `SEO title must be at most ${SEO_TITLE_MAX_LEN} characters.`;
  }
  if (input.seoDescription.trim().length > SEO_DESCRIPTION_MAX_LEN) {
    errors.seoDescription = isBn
      ? `SEO বিবরণ সর্বোচ্চ ${SEO_DESCRIPTION_MAX_LEN} অক্ষরের হতে হবে।`
      : `SEO description must be at most ${SEO_DESCRIPTION_MAX_LEN} characters.`;
  }

  const google = input.googleSiteVerification.trim();
  if (google && !SITE_VERIFICATION_RE.test(google)) {
    errors.googleSiteVerification = isBn
      ? "সঠিক Google verification কোড দিন (৮–১২০ অক্ষর, শুধু অক্ষর/সংখ্যা/.-_)।"
      : "Invalid Google verification code (8–120 alphanumeric, '.', '-', '_' chars).";
  }

  const bing = input.bingSiteVerification.trim();
  if (bing && !SITE_VERIFICATION_RE.test(bing)) {
    errors.bingSiteVerification = isBn
      ? "সঠিক Bing verification কোড দিন (৮–১২০ অক্ষর, শুধু অক্ষর/সংখ্যা/.-_)।"
      : "Invalid Bing verification code (8–120 alphanumeric, '.', '-', '_' chars).";
  }

  const metaPixel = input.metaPixelId.trim();
  if (metaPixel && !META_PIXEL_RE.test(metaPixel)) {
    errors.metaPixelId = isBn
      ? "Meta Pixel ID অবশ্যই ১০–২০ সংখ্যার হতে হবে (যেমন 123456789012345)।"
      : "Meta Pixel ID must be 10–20 digits (e.g. 123456789012345).";
  }

  const ga4 = input.ga4MeasurementId.trim();
  if (ga4 && !GA4_RE.test(ga4)) {
    errors.ga4MeasurementId = isBn
      ? "GA4 ID অবশ্যই G- দিয়ে শুরু হতে হবে (যেমন G-XXXXXXXXXX)।"
      : "GA4 Measurement ID must match G-XXXXXXXXXX (uppercase alphanumeric).";
  }

  const tiktok = input.tiktokPixelId.trim();
  if (tiktok && !TIKTOK_RE.test(tiktok)) {
    errors.tiktokPixelId = isBn
      ? "TikTok Pixel ID অবশ্যই ৮–৩২ অক্ষরের বড় হাতের অক্ষর/সংখ্যা হতে হবে।"
      : "TikTok Pixel ID must be 8–32 uppercase letters or digits.";
  }

  if (input.allowCapiGtm) {
    const gtm = input.gtmId.trim();
    if (gtm && !GTM_RE.test(gtm)) {
      errors.gtmId = isBn
        ? "GTM ID অবশ্যই GTM- দিয়ে শুরু হতে হবে (যেমন GTM-XXXXXXX)।"
        : "GTM ID must match GTM-XXXXXXX (uppercase alphanumeric).";
    }

    const capi = input.metaCapiToken.trim();
    if (capi && (capi.includes("<") || capi.includes(">") || /\s/.test(capi))) {
      errors.metaCapiToken = isBn
        ? "সঠিক Meta CAPI টোকেন দিন (কোনো স্পেস বা HTML ট্যাগ থাকতে পারবে না)।"
        : "Invalid Meta CAPI token (must not contain spaces or angle brackets).";
    }

    const testCode = input.metaTestEventCode.trim();
    if (testCode && !TEST_CODE_RE.test(testCode)) {
      errors.metaTestEventCode = isBn
        ? "Meta Test Event Code ৪–৬৪ অক্ষরের অক্ষর/সংখ্যা/-/_ হতে হবে।"
        : "Meta Test Event Code must be 4–64 letters, digits, '-' or '_'.";
    }
  }

  return errors;
}

export function buildStoreSeoUpdatePayload(
  input: StoreSeoTrackingInput & { clearMetaCapiToken: boolean },
) {
  const payload: {
    seoTitle: string;
    seoDescription: string;
    googleSiteVerification: string | null;
    bingSiteVerification: string | null;
    metaPixelId: string | null;
    metaCapiToken?: string | null;
    metaTestEventCode?: string | null;
    gtmId?: string | null;
    ga4MeasurementId: string | null;
    tiktokPixelId: string | null;
  } = {
    seoTitle: input.seoTitle.trim(),
    seoDescription: input.seoDescription.trim(),
    googleSiteVerification: input.googleSiteVerification.trim() || null,
    bingSiteVerification: input.bingSiteVerification.trim() || null,
    metaPixelId: input.metaPixelId.trim() || null,
    ga4MeasurementId: input.ga4MeasurementId.trim() || null,
    tiktokPixelId: input.tiktokPixelId.trim() || null,
  };

  if (input.clearMetaCapiToken) {
    // Clearing an existing token is always allowed by backend (even after downgrade)
    payload.metaCapiToken = "";
  } else if (input.allowCapiGtm && input.metaCapiToken.trim()) {
    payload.metaCapiToken = input.metaCapiToken.trim();
  }

  if (input.allowCapiGtm) {
    payload.metaTestEventCode = input.metaTestEventCode.trim() || null;
    payload.gtmId = input.gtmId.trim() || null;
  }

  return payload;
}
