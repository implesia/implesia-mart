import {
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";
import { isSameOrigin } from "@/lib/auth/cookies";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/notifications/${encodeURIComponent(id)}`,
    { method: "GET" },
  );
  return forwardCustomerResponse(response, rotated);
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }

  const { id } = await context.params;
  const body = await request.text();
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/notifications/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body,
    },
  );
  return forwardCustomerResponse(response, rotated);
}
