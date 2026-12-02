import { NextResponse } from "next/server";

const API = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json(
      { valid: false, expires_at: null },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  let response: Response;
  try {
    response = await fetch(
      `${API}/api/v1/customer/auth/reset-password/validate?token=${encodeURIComponent(token)}`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
      },
    );
  } catch {
    return NextResponse.json(
      { valid: false, expires_at: null },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const text = await response.text();
  return new NextResponse(text || '{"valid":false,"expires_at":null}', {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}
