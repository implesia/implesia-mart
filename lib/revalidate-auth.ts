import { createHmac, timingSafeEqual } from "node:crypto";

export const REVALIDATE_MAX_TAGS = 100;
export const REVALIDATE_MAX_AGE_SECONDS = 300; // 5 minutes

export function signRevalidatePayload(
  secret: string,
  timestampSeconds: string,
  rawBody: string,
): string {
  return createHmac("sha256", secret)
    .update(`${timestampSeconds}.${rawBody}`)
    .digest("hex");
}

export function verifyRevalidateSignature(input: {
  secret: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  rawBody: string;
  nowMs?: number;
}): { ok: true } | { ok: false; reason: string } {
  const secret = input.secret.trim();
  if (!secret) {
    return { ok: false, reason: "revalidation_not_configured" };
  }
  const tsRaw = (input.timestampHeader ?? "").trim();
  const sigRaw = (input.signatureHeader ?? "").trim().toLowerCase();
  if (!tsRaw || !sigRaw) {
    return { ok: false, reason: "missing_signature" };
  }
  const tsNum = Number(tsRaw);
  if (!Number.isFinite(tsNum) || !Number.isInteger(tsNum)) {
    return { ok: false, reason: "invalid_timestamp" };
  }
  const nowSec = Math.floor((input.nowMs ?? Date.now()) / 1000);
  if (Math.abs(nowSec - tsNum) > REVALIDATE_MAX_AGE_SECONDS) {
    return { ok: false, reason: "expired_timestamp" };
  }
  const expected = signRevalidatePayload(secret, tsRaw, input.rawBody);
  const actualBuf = Buffer.from(sigRaw, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    return { ok: false, reason: "invalid_signature" };
  }
  return { ok: true };
}

export function parseRevalidateTagsBody(
  rawBody: string,
): { ok: true; tags: string[]; rejected: unknown[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { ok: false, error: "Invalid JSON body" };
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { tags?: unknown }).tags)) {
    return { ok: false, error: "Body must contain a tags array" };
  }
  const rawTags = (parsed as { tags: unknown[] }).tags;
  if (rawTags.length === 0) {
    return { ok: false, error: "tags must not be empty" };
  }
  if (rawTags.length > REVALIDATE_MAX_TAGS) {
    return { ok: false, error: `At most ${REVALIDATE_MAX_TAGS} tags per request` };
  }
  const tags: string[] = [];
  const rejected: unknown[] = [];
  for (const item of rawTags) {
    if (typeof item !== "string" || !item.trim() || item.trim().length > 200) {
      rejected.push(item);
      continue;
    }
    tags.push(item.trim());
  }
  return { ok: true, tags, rejected };
}
