import { isSameOrigin } from "@/lib/auth/cookies";
import {
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";

export async function GET(request: Request) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }
  const { search } = new URL(request.url);
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/conversations${search}`,
  );
  return forwardCustomerResponse(response, rotated);
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }
  const body = await request.text();
  const { response, rotated } = await proxyCustomerRequest(
    "/api/v1/customer/conversations",
    {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    },
  );
  return forwardCustomerResponse(response, rotated);
}
