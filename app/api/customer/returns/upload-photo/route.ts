import { NextResponse } from "next/server";

import {
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";
import { isSameOrigin } from "@/lib/auth/cookies";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: { message: "Invalid multipart upload payload." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { response, rotated } = await proxyCustomerRequest(
    "/api/v1/customer/returns/upload-photo",
    {
      method: "POST",
      body: formData,
    },
  );
  return forwardCustomerResponse(response, rotated);
}
