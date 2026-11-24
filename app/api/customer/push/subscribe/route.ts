import { NextResponse } from "next/server";

import {
  applyCustomerPair,
  clearCustomerCookies,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";
import { isSameOrigin } from "@/lib/auth/cookies";

async function forward(request: Request, method: "POST" | "DELETE") {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { message: "Forbidden" } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const body = await request.text();
  const { response, rotated } = await proxyCustomerRequest(
    "/api/v1/customer/push/subscribe",
    {
      method,
      headers: { "Content-Type": "application/json" },
      body,
    },
  );

  if (response.status === 204) {
    const res = new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
    if (rotated) applyCustomerPair(res, rotated);
    return res;
  }

  const text = await response.text();
  const res = new NextResponse(text || "{}", {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
  if (response.status === 401) clearCustomerCookies(res);
  else if (rotated) applyCustomerPair(res, rotated);
  return res;
}

export async function POST(request: Request) {
  return forward(request, "POST");
}

export async function DELETE(request: Request) {
  return forward(request, "DELETE");
}
