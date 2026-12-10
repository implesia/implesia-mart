import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import {
  parseRevalidateTagsBody,
  revalidateTagsWithConcurrency,
  verifyRevalidateSignature,
} from "@/lib/revalidate-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const secret = process.env.REVALIDATE_SECRET ?? "";
  const auth = verifyRevalidateSignature({
    secret,
    timestampHeader: request.headers.get("x-revalidate-timestamp"),
    signatureHeader: request.headers.get("x-revalidate-signature"),
    rawBody,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = parseRevalidateTagsBody(rawBody);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Use `{ expire: 0 }` instead of `"max"` so `@vinext/cloudflare` performs an immediate
  // hard eviction (`cache.purge`) rather than stale-while-revalidate (`cache.invalidate`)
  // (see @vinext/cloudflare/dist/cache/workers-cache-invalidation.js). vinext automatically
  // batches all CDN tag purges from this Route Handler into one adapter call at request end
  // (see vinext/dist/shims/cache-request-state.js `flushCdnTagInvalidations`).
  const { succeeded, failed } = await revalidateTagsWithConcurrency(
    parsed.tags,
    (tag) => revalidateTag(tag, { expire: 0 }),
    10,
  );

  if (failed.length > 0) {
    return NextResponse.json(
      {
        error: "revalidation_failed",
        revalidated: succeeded.length,
        failed,
        tags: succeeded,
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { revalidated: succeeded.length, tags: succeeded },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
