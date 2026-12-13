import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/auth/cookies";
import {
  applyCustomerPair,
  clearCustomerCookies,
  forbiddenCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";
import { resolveDropshipperBackendPath } from "@/lib/dropshipper/bff-allowlist";

async function handle(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  const { path } = await context.params;
  const backendPath = resolveDropshipperBackendPath(path);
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

export async function PUT(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handle(request, context);
}
