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

  for (const tag of parsed.tags) {
    revalidateTag(tag, "max");
  }

  return NextResponse.json(
    { revalidated: parsed.tags.length, tags: parsed.tags },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
