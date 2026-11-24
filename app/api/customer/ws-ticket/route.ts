import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/auth/cookies";
import {
  applyCustomerPair,
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";
import { buildPublicWsUrl } from "@/lib/realtime/ws-url";

const API = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  let upstream: Response;
  let rotated: Awaited<ReturnType<typeof proxyCustomerRequest>>["rotated"];
  try {
    const proxied = await proxyCustomerRequest("/api/v1/customer/ws-ticket", {
      method: "POST",
    });
    upstream = proxied.response;
    rotated = proxied.rotated;
  } catch {
    return NextResponse.json(
      { error: { message: "Could not reach the API." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!upstream.ok) {
    return forwardCustomerResponse(upstream, rotated);
  }

  const data = (await upstream.json()) as {
    ticket: string;
    expires_in?: number;
    scope?: string;
    channels?: string[];
  };
  const wsUrl = buildPublicWsUrl(API, process.env.NEXT_PUBLIC_WS_URL);
  const result = NextResponse.json(
    {
      ticket: data.ticket,
      expiresIn: data.expires_in ?? 30,
      scope: data.scope ?? "customer",
      channels: Array.isArray(data.channels) ? data.channels : [],
      wsUrl,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (rotated) {
    applyCustomerPair(result, rotated);
  }
  return result;
}
