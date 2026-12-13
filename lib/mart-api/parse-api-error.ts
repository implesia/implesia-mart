/**
 * Shared reader for Mart API error bodies.
 * Shapes covered:
 * - FastAPI / 422 validation array (`detail: [{ loc, msg }]`, or a raw array)
 * - AppError envelope (`error.message`, `error.message_bn`, `error.details`, `error.code`)
 * - `plan_limit` (same envelope; `code` is `plan_limit`)
 * - string `detail` or top-level `message`
 */

export type ParsedApiError = {
  message: string;
  messageBn: string | null;
  code: string | null;
  details: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validationMessages(list: unknown[]): string[] {
  const out: string[] = [];
  for (const item of list) {
    if (typeof item === "string" && item.trim()) {
      out.push(item.trim());
      continue;
    }
    const rec = asRecord(item);
    if (!rec) continue;
    const msg = text(rec.msg) || text(rec.message);
    if (!msg) continue;
    const loc = Array.isArray(rec.loc)
      ? rec.loc
          .filter((part): part is string => typeof part === "string" && part !== "body" && part !== "query")
          .join(".")
      : "";
    out.push(loc ? `${loc}: ${msg}` : msg);
  }
  return out;
}

function detectActiveClientLocale(): "bn" | "en" | null {
  if (typeof document === "undefined") return null;
  const docLang = (document.documentElement.lang || "").toLowerCase();
  if (docLang === "bn" || docLang === "en") return docLang;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith("im_lang=")) {
      const val = trimmed.slice("im_lang=".length).trim().toLowerCase();
      if (val === "bn" || val === "en") return val;
    }
  }
  return null;
}

export function parseApiErrorBody(
  body: unknown,
  fallback = "Request failed.",
  locale?: "bn" | "en",
): ParsedApiError {
  if (Array.isArray(body)) {
    const msgs = validationMessages(body);
    return {
      message: msgs.join(" ") || fallback,
      messageBn: null,
      code: null,
      details: body,
    };
  }

  const rec = asRecord(body);
  if (!rec) {
    return { message: fallback, messageBn: null, code: null, details: null };
  }

  const err = asRecord(rec.error);
  const detailsRec = asRecord(err?.details);
  const code = text(err?.code) || text(rec.code) || null;
  let messageBn = text(err?.message_bn) || text(detailsRec?.message_bn) || null;
  if (messageBn === "") messageBn = null;

  let message = "";
  let details: unknown = err && "details" in err ? err.details : null;

  if (Array.isArray(rec.detail)) {
    const msgs = validationMessages(rec.detail);
    if (msgs.length) message = msgs.join(" ");
    details = rec.detail;
  }

  if (!message) message = text(err?.message);
  if (!message && typeof rec.error === "string") message = rec.error.trim();
  if (!message) message = text(rec.detail);
  if (!message) message = text(rec.message);

  if (Array.isArray(err?.details)) {
    const extra = validationMessages(err.details);
    if (!message && extra.length) message = extra.join(" ");
    details = err.details;
  } else if (!message) {
    message = text(err?.details);
  }

  const activeLocale = locale ?? detectActiveClientLocale();
  if (activeLocale === "bn" && messageBn) {
    message = messageBn;
  } else if (!message && messageBn) {
    message = messageBn;
  }

  return {
    message: message || fallback,
    messageBn,
    code,
    details,
  };
}
