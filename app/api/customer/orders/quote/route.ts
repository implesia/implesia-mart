import { NextResponse } from "next/server";

import {
  clearCustomerCookies,
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
  proxyGuestFallbackRequest,
} from "@/lib/auth/customer-bff";
import { forwardClientContextHeaders, isSameOrigin } from "@/lib/auth/cookies";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  let bodyStr: string;
  try {
    bodyStr = await request.text();
  } catch {
    return NextResponse.json(
      { error: { message: "Invalid quote payload." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const headers: Record<string, string> = forwardClientContextHeaders(request);
  const cartToken = request.headers.get("x-cart-token");
  if (cartToken) {
    headers["X-Cart-Token"] = cartToken;
  }

  const { response, rotated } = await proxyCustomerRequest(
    "/api/v1/orders/quote",
    {
      method: "POST",
      body: bodyStr,
      headers,
    },
  );

  // If the customer's access/refresh cookies were expired or revoked, fall back
  // cleanly to the guest quote while clearing the stale cookies.
  if (response.status === 401) {
    const guestResponse = await proxyGuestFallbackRequest(
      "/api/v1/orders/quote",
      {
        method: "POST",
        body: bodyStr,
        headers,
      },
    );
    const fallback = await forwardCustomerResponse(guestResponse, null, {
      clearOn401: false,
    });
    clearCustomerCookies(fallback);
    return fallback;
  }

  return forwardCustomerResponse(response, rotated);
}
