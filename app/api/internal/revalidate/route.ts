import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import {
  parseRevalidateTagsBody,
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

  // F4: Use `{ expire: 0 }` for immediate hard eviction (`cache.purge`) rather than SWR.
  // `revalidateTag()` calls are synchronous here and vinext batches CDN purges at request
  // end; CDN purge failures (including 429) are logged internally by vinext and self-heal
  // after the 300s ISR lifetime. Only surface 502 if a data-cache invalidation throws.
  const succeeded: string[] = [];
  const failed: string[] = [];
  for (const tag of parsed.tags) {
    try {
      await Promise.resolve(revalidateTag(tag, { expire: 0 }));
      succeeded.push(tag);
    } catch {
      failed.push(tag);
    }
  }

  if (failed.length > 0) {
    return NextResponse.json(
      {
        error: "revalidation_failed",
        revalidated: succeeded.length,
        failed,
        tags: succeeded,
        rejected: parsed.rejected,
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      revalidated: succeeded.length,
      tags: succeeded,
      rejected: parsed.rejected,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
