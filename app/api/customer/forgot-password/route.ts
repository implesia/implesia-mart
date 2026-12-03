import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/auth/cookies";

const API = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: "forbidden", message: "Forbidden" } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_request", message: "Invalid request." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const cfIp = request.headers.get("cf-connecting-ip");
  const xff = request.headers.get("x-forwarded-for");
  if (cfIp) headers["cf-connecting-ip"] = cfIp;
  if (xff) headers["x-forwarded-for"] = xff;

  let response: Response;
  try {
    response = await fetch(`${API}/api/v1/customer/auth/forgot-password`, {
      method: "POST",
      headers,
      body: bodyText,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: { code: "service_unavailable", message: "Could not reach server." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const text = await response.text();
  return new NextResponse(text || "{}", {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}
