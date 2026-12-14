import { NextResponse } from "next/server";

import {
  applyCustomerPair,
  clearCustomerCookies,
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
  proxyGuestFallbackRequest,
} from "@/lib/auth/customer-bff";
import { forwardClientContextHeaders, isSameOrigin } from "@/lib/auth/cookies";

export async function GET(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { message: "Forbidden" } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { search } = new URL(request.url);
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/orders${search}`,
  );

  if (!response.ok) {
    const errorText = await response.text();
    const res = new NextResponse(errorText || "{}", {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
    if (response.status === 401) {
      clearCustomerCookies(res);
    }
    return res;
  }

  const data = await response.json();
  const result = NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });

  if (rotated) {
    applyCustomerPair(result, rotated);
  }

  return result;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  let bodyStr: string;
  try {
    bodyStr = await request.text();
  } catch {
    return NextResponse.json(
      { error: { message: "Invalid order payload." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const headers: Record<string, string> = forwardClientContextHeaders(request);
  const idempotencyKey = request.headers.get("idempotency-key");
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }
  const cartToken = request.headers.get("x-cart-token");
  if (cartToken) {
    headers["X-Cart-Token"] = cartToken;
  }

  const { response, rotated } = await proxyCustomerRequest("/api/v1/orders", {
    method: "POST",
    body: bodyStr,
    headers,
  });

  if (response.status === 401) {
    const guestResponse = await proxyGuestFallbackRequest("/api/v1/orders", {
      method: "POST",
      body: bodyStr,
      headers,
    });
    const fallback = await forwardCustomerResponse(guestResponse, null, {
      clearOn401: false,
    });
    clearCustomerCookies(fallback);
    return fallback;
  }

  return forwardCustomerResponse(response, rotated);
}
