import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/auth/cookies";
import {
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }
  const { id } = await context.params;
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: { message: "Invalid image upload payload." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/conversations/${encodeURIComponent(id)}/attachment`,
    {
      method: "POST",
      body: formData,
    },
  );
  return forwardCustomerResponse(response, rotated);
}
