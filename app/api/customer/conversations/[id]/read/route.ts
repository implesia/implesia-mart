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
  const { response, rotated } = await proxyCustomerRequest(
    `/api/v1/customer/conversations/${encodeURIComponent(id)}/read`,
    { method: "POST" },
  );
  return forwardCustomerResponse(response, rotated);
}
