import { NextResponse } from "next/server";
import { authorizeOrderAccess, publicOrderView } from "@/lib/order-access";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const { orderNumber } = await context.params;
  const url = new URL(request.url);
  const token =
    url.searchParams.get("t") ??
    request.headers.get("x-order-token");
  const grant = url.searchParams.get("g");
  const email = url.searchParams.get("email");

  // SEC-011: email+orderNumber must not travel in query strings (logs / Referer).
  // Guests use confirmation links (`?g=` / cookie) or POST /lookup (resend only).
  if (email && !token && !grant) {
    return NextResponse.json(
      {
        error:
          "Email lookup moved. Use your confirmation link, or request a fresh link from the order page.",
      },
      { status: 400 },
    );
  }

  if (token || grant) {
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "order-token-lookup"),
      limit: 60,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many lookup attempts. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }
  }

  const access = await authorizeOrderAccess(orderNumber, {
    token,
    grant,
    email: null,
  });
  if (!access.ok) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order: publicOrderView(access.order) });
}
