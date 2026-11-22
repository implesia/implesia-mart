import { issueAdminWsTicket } from "@/lib/auth/bff";

export async function POST(request: Request) {
  return issueAdminWsTicket(request);
}
