/**
 * Pure NID soft-check rules. No Tesseract import: the browser worker lives in
 * `nid-ocr.ts`. The apply payload uses only the keys the API allows.
 */

export const NID_OCR_ENGINE = "tesseract.js";
export const NID_OCR_LANGS = "eng+ben";

export const NID_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const NID_IMAGE_ACCEPT = NID_IMAGE_MIME_TYPES.join(",");
export const NID_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export const NID_CHECK_LIST_MAX = 20;
export const NID_CHECK_ITEM_MAX = 64;

export const NID_CLEAR_PHOTO_BN = "পরিষ্কার NID ছবি দিন";
export const NID_CLEAR_PHOTO_EN = "Please upload a clear photo of your NID";

/** Phrases a Bangladesh NID card is expected to contain. Order is stable. */
export const NID_KEYWORDS = [
  "National ID",
  "NID No",
  "NID",
  "Date of Birth",
  "জাতীয় পরিচয়পত্র",
  "Government of the People's Republic of Bangladesh",
  "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার",
] as const;

const NID_LENGTHS = new Set([10, 13, 17]);
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

export const NID_CHECK_DETAIL_KEYS = [
  "keywords_found",
  "keyword_match",
  "number_match",
  "extracted_numbers",
  "typed_nid_length",
  "engine",
  "langs",
  "confidence",
  "checked_at",
] as const;

export type NidCheckStatus = "passed" | "needs_review";
export type NidImageGuardCode = "invalid_kyc_file_type" | "kyc_file_too_large";
export type NidLocale = "bn" | "en";

export type NidCheckDetailsPayload = {
  keywords_found: string[];
  keyword_match: boolean;
  number_match: boolean;
  extracted_numbers: string[];
  typed_nid_length: number;
  engine: string;
  langs: string;
  confidence: number | null;
  checked_at: string;
};

export type NidCheckSubmission = {
  status: NidCheckStatus;
  details: NidCheckDetailsPayload;
};

export type NidCheckDetailsView = {
  keywordsFound: string[];
  keywordMatch: boolean;
  numberMatch: boolean;
  extractedNumbers: string[];
  typedNidLength: number;
  engine: string;
  langs: string;
  confidence: number | null;
  checkedAt: string;
};

export type NidOcrSideResult = {
  text: string;
  confidence: number | null;
  ok: boolean;
};

export type NidOcrCapture = {
  front: NidOcrSideResult | null;
  back: NidOcrSideResult | null;
  checkedAt: string | null;
};

export function emptyNidOcrCapture(): NidOcrCapture {
  return { front: null, back: null, checkedAt: null };
}

export function withNidOcrSide(
  capture: NidOcrCapture,
  side: "front" | "back",
  result: NidOcrSideResult,
  checkedAt: string,
): NidOcrCapture {
  return { ...capture, [side]: result, checkedAt };
}

export function convertBanglaDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)));
}

/** Lowercase, collapse whitespace, map Bangla digits, and drop invisible spaces. */
export function normalizeNidOcrText(value: string): string {
  return convertBanglaDigits(value)
    .normalize("NFC")
    .replace(/[\u200b\u200c\u200d\ufeff]/g, "")
    .replace(/[’‘`´]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function squashSpacing(value: string): string {
  return value.replace(/[\s\-–—]+/g, "");
}

export function nidDigits(value: string): string {
  return convertBanglaDigits(value).replace(/\D/g, "");
}

export function findNidKeywords(raw: string): string[] {
  const normalized = normalizeNidOcrText(raw);
  const compact = squashSpacing(normalized);
  const found: string[] = [];
  for (const keyword of NID_KEYWORDS) {
    const keyNorm = normalizeNidOcrText(keyword);
    if (keyword === "NID") {
      if (/(^|[^a-z0-9])nid([^a-z0-9]|$)/.test(normalized)) found.push(keyword);
      continue;
    }
    const keyCompact = squashSpacing(keyNorm);
    if (normalized.includes(keyNorm) || (keyCompact.length >= 4 && compact.includes(keyCompact))) {
      found.push(keyword);
    }
  }
  return found;
}

/** Digit runs of 10, 13, or 17. Spaces and dashes inside a run are ignored. */
export function extractNidDigitRuns(raw: string): string[] {
  const text = convertBanglaDigits(raw);
  const found: string[] = [];
  const seen = new Set<string>();
  const push = (digits: string) => {
    if (!NID_LENGTHS.has(digits.length) || seen.has(digits) || found.length >= NID_CHECK_LIST_MAX) return;
    seen.add(digits);
    found.push(digits);
  };

  for (const chunk of text.split(/[^0-9\s\-–—]+/)) {
    const tokens = chunk
      .split(/\s+/)
      .map((token) => token.replace(/[-–—]/g, ""))
      .filter((token) => /^\d+$/.test(token));
    let index = 0;
    while (index < tokens.length && found.length < NID_CHECK_LIST_MAX) {
      const token = tokens[index] ?? "";
      if (NID_LENGTHS.has(token.length)) {
        push(token);
        index += 1;
        continue;
      }
      let combined = "";
      let next = index;
      let consumed = false;
      while (next < tokens.length && combined.length < 17) {
        const piece = tokens[next] ?? "";
        if (next > index && NID_LENGTHS.has(piece.length)) break;
        combined += piece;
        next += 1;
        if (NID_LENGTHS.has(combined.length)) {
          push(combined);
          index = next;
          consumed = true;
          break;
        }
      }
      if (!consumed) index += 1;
    }
  }
  return found;
}

export function nidNumbersMatch(extracted: readonly string[], typedNid: string): boolean {
  const typed = nidDigits(typedNid);
  if (!NID_LENGTHS.has(typed.length)) return false;
  return extracted.some((item) => nidDigits(item) === typed);
}

export function nidCheckStatusFromMatches(
  keywordMatch: boolean,
  numberMatch: boolean,
): NidCheckStatus {
  return keywordMatch && numberMatch ? "passed" : "needs_review";
}

export function capNidCheckStrings(items: readonly string[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    const text = item.trim();
    if (!text || [...text].length > NID_CHECK_ITEM_MAX) continue;
    out.push(text);
    if (out.length === NID_CHECK_LIST_MAX) break;
  }
  return out;
}

export function clampNidConfidence(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const clamped = Math.min(100, value);
  return Math.round(clamped * 100) / 100;
}

export function validateNidImageFile(file: {
  type: string;
  size: number;
}): NidImageGuardCode | null {
  const type = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!NID_IMAGE_MIME_TYPES.includes(type as (typeof NID_IMAGE_MIME_TYPES)[number])) {
    return "invalid_kyc_file_type";
  }
  if (!Number.isFinite(file.size) || file.size <= 0) return "invalid_kyc_file_type";
  if (file.size > NID_IMAGE_MAX_BYTES) return "kyc_file_too_large";
  return null;
}

/** Blank is allowed. Anything else must be digits of length 10, 13, or 17. */
export function validateTypedNid(value: string): "invalid_nid_number" | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed) || !NID_LENGTHS.has(trimmed.length)) return "invalid_nid_number";
  return null;
}

export function typedNidErrorMessage(locale: NidLocale): string {
  return locale === "bn"
    ? "এনআইডি নম্বর শুধু সংখ্যা হতে হবে এবং দৈর্ঘ্য ১০, ১৩ অথবা ১৭ হতে হবে।"
    : "NID number must be 10, 13, or 17 digits.";
}

export function nidOcrProgressLabel(locale: NidLocale): string {
  return locale === "bn" ? "NID ছবি যাচাই হচ্ছে…" : "Checking NID photo…";
}

export function nidReuploadLabel(locale: NidLocale): string {
  return locale === "bn" ? "আবার ছবি দিন" : "Upload another photo";
}

function combinedConfidence(sides: readonly NidOcrSideResult[]): number | null {
  const values = sides
    .map((side) => clampNidConfidence(side.confidence))
    .filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return clampNidConfidence(average);
}

export function buildNidCheckSubmission(
  capture: NidOcrCapture,
  typedNid: string,
): NidCheckSubmission | null {
  const sides = [capture.front, capture.back].filter((side): side is NidOcrSideResult => side !== null);
  if (sides.length === 0 || !capture.checkedAt) return null;

  const text = sides.map((side) => side.text).join("\n");
  const keywords = capNidCheckStrings(findNidKeywords(text));
  const numbers = capNidCheckStrings(extractNidDigitRuns(text));
  const keywordMatch = keywords.length > 0;
  const numberMatch = nidNumbersMatch(numbers, typedNid);
  const typedLength = Math.min(40, nidDigits(typedNid).length);
  const details: NidCheckDetailsPayload = {
    keywords_found: keywords,
    keyword_match: keywordMatch,
    number_match: numberMatch,
    extracted_numbers: numbers,
    typed_nid_length: typedLength,
    engine: NID_OCR_ENGINE,
    langs: NID_OCR_LANGS,
    confidence: combinedConfidence(sides),
    checked_at: capture.checkedAt,
  };
  return {
    status: nidCheckStatusFromMatches(keywordMatch, numberMatch),
    details,
  };
}

export function parseNidCheckStatus(value: unknown): NidCheckStatus | null {
  if (value === "passed" || value === "needs_review") return value;
  return null;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function parseNidCheckDetails(raw: unknown): NidCheckDetailsView | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const typedLength = record.typed_nid_length;
  return {
    keywordsFound: stringList(record.keywords_found),
    keywordMatch: Boolean(record.keyword_match),
    numberMatch: Boolean(record.number_match),
    extractedNumbers: stringList(record.extracted_numbers),
    typedNidLength:
      typeof typedLength === "number" && Number.isFinite(typedLength) ? typedLength : 0,
    engine: typeof record.engine === "string" ? record.engine : "",
    langs: typeof record.langs === "string" ? record.langs : "",
    confidence: clampNidConfidence(
      typeof record.confidence === "number" ? record.confidence : null,
    ),
    checkedAt: typeof record.checked_at === "string" ? record.checked_at : "",
  };
}

export type NidCheckBadgeTone = "passed" | "needs_review" | "unchecked";

export type NidCheckBadgeModel = {
  label: string;
  tone: NidCheckBadgeTone;
  badgeClass: string;
  detailsSummary: string;
  lines: Array<{ label: string; value: string }>;
};

const BADGE_CLASS: Record<NidCheckBadgeTone, string> = {
  passed:
    "inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200",
  needs_review:
    "inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200",
  unchecked:
    "inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200",
};

export function formatNidCheckedAt(iso: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date);
  } catch {
    return iso;
  }
}

export function nidCheckBadgeModel(
  status: NidCheckStatus | null,
  details: NidCheckDetailsView | null,
  locale: NidLocale,
): NidCheckBadgeModel {
  const tone: NidCheckBadgeTone =
    status === "passed" ? "passed" : status === "needs_review" ? "needs_review" : "unchecked";
  const label =
    tone === "passed"
      ? locale === "bn"
        ? "NID যাচাই পাস"
        : "NID check passed"
      : tone === "needs_review"
        ? locale === "bn"
          ? "NID পর্যালোচনা দরকার"
          : "NID needs review"
        : locale === "bn"
          ? "যাচাই হয়নি"
          : "Not checked";
  const lines = details
    ? [
        {
          label: locale === "bn" ? "পাওয়া কীওয়ার্ড" : "Keywords found",
          value: details.keywordsFound.length > 0 ? details.keywordsFound.join(", ") : "—",
        },
        {
          label: locale === "bn" ? "নম্বর মিলেছে" : "Number match",
          value: details.numberMatch
            ? locale === "bn"
              ? "হ্যাঁ"
              : "Yes"
            : locale === "bn"
              ? "না"
              : "No",
        },
        {
          label: locale === "bn" ? "নির্ভুলতা" : "Confidence",
          value: details.confidence === null ? "—" : String(details.confidence),
        },
        {
          label: locale === "bn" ? "যাচাইয়ের সময়" : "Checked at",
          value: formatNidCheckedAt(details.checkedAt),
        },
      ]
    : [];
  return {
    label,
    tone,
    badgeClass: BADGE_CLASS[tone],
    detailsSummary: locale === "bn" ? "মিলের বিবরণ" : "Match details",
    lines,
  };
}
