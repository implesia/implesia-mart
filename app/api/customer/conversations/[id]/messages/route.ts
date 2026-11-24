import { isSameOrigin } from "@/lib/auth/cookies";
import {
  forbiddenCustomerResponse,
  forwardCustomerResponse,
  proxyCustomerRequest,
} from "@/lib/auth/customer-bff";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }
  const { id } = await context.params;
  const { search } = new URL(request.url);
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/conversations/${encodeURIComponent(id)}/messages${search}`,
  );
  return forwardCustomerResponse(response, rotated);
}

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) {
    return forbiddenCustomerResponse();
  }
  const { id } = await context.params;
  const body = await request.text();
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/conversations/${encodeURIComponent(id)}/messages`,
    {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    },
  );
  return forwardCustomerResponse(response, rotated);
}
