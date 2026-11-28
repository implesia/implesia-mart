import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/auth/cookies";
import {
  applyCustomerPair,
  clearCustomerCookies,
  forbiddenCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";

const ALLOWED_PATH_PREFIXES = [
  "apply",
  "me",
  "profile",
  "catalog",
  "orders",
  "fraud-check",
  "wallet",
  "payouts",
  "topups",
  "store",
  "external-products",
  "incomplete-orders",
  "analytics",
  "billing",
] as const;

function resolveAllowedPath(segments: string[] | undefined): string | null {
  if (!segments || segments.length === 0) return null;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("\\") || seg.includes("/")) {
      return null;
    }
  }
  const head = segments[0];
  if (!ALLOWED_PATH_PREFIXES.includes(head as (typeof ALLOWED_PATH_PREFIXES)[number])) {
    return null;
  }
  return `/api/v1/dropshipper/${segments.map(encodeURIComponent).join("/")}`;
}

async function handle(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  const { path } = await context.params;
  const backendPath = resolveAllowedPath(path);
  if (!backendPath) {
    return NextResponse.json(
      { error: { message: "Not found" } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const url = new URL(request.url);
  const fullPath = url.search ? `${backendPath}${url.search}` : backendPath;
  const method = request.method.toUpperCase();

  const headers: Record<string, string> = {};
  const idemKey = request.headers.get("idempotency-key");
  if (idemKey) {
    headers["Idempotency-Key"] = idemKey;
  }

  let body: BodyInit | undefined;
  if (method !== "GET" && method !== "HEAD") {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      try {
        body = await request.formData();
      } catch {
        return NextResponse.json(
          { error: { message: "Invalid multipart upload payload." } },
          { status: 400, headers: { "Cache-Control": "no-store" } },
        );
      }
    } else {
      body = await request.text();
      if (contentType) {
        headers["Content-Type"] = contentType;
      }
    }
  }

  const { response, rotated } = await proxyCustomerRequest(fullPath, {
    method,
    headers,
    body,
  });

  const payloadText = await response.text();
  const out = new NextResponse(payloadText || "{}", {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });

  if (response.status === 401) {
    clearCustomerCookies(out);
  } else if (rotated) {
    applyCustomerPair(out, rotated);
  }

  return out;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handle(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handle(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handle(request, context);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handle(request, context);
}
