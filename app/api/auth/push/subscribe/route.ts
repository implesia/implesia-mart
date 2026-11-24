import { proxyAdmin } from "@/lib/auth/bff";

export async function POST(request: Request) {
  return proxyAdmin(request, "api/v1/auth/push/subscribe");
}

export async function DELETE(request: Request) {
  return proxyAdmin(request, "api/v1/auth/push/subscribe");
}
