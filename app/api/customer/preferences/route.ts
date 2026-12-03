import { NextResponse } from "next/server";

import { applyCustomerPair, clearCustomerCookies, proxyCustomerRequest } from "@/lib/auth/customer-bff";
import { isSameOrigin } from "@/lib/auth/cookies";

async function forward(request: Request, method: "GET" | "PATCH") {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { message: "Forbidden" } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const body = method === "PATCH" ? await request.text() : undefined;
  const { response, rotated } = await proxyCustomerRequest("/api/v1/customer/preferences", {
    method,
    body,
  });
  const text = await response.text();
  const result = new NextResponse(text || "{}", {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
  if (response.status === 401) clearCustomerCookies(result);
  if (rotated) applyCustomerPair(result, rotated);
  return result;
}

export function GET(request: Request) {
  return forward(request, "GET");
}

export function PATCH(request: Request) {
  return forward(request, "PATCH");
}
