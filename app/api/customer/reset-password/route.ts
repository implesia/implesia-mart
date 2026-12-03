import { NextResponse } from "next/server";

import { clearCustomerCookies } from "@/lib/auth/customer-bff";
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

  let response: Response;
  try {
    response = await fetch(`${API}/api/v1/customer/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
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
  const out = new NextResponse(text || "{}", {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
  if (response.ok) {
    clearCustomerCookies(out);
  }
  return out;
}
