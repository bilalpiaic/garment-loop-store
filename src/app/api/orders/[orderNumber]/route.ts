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
  const token = url.searchParams.get("t") ?? request.headers.get("x-order-token");
  const email = url.searchParams.get("email");

  // SEC-011: email+orderNumber must not travel in query strings (logs / Referer).
  // Guests use POST /api/orders/:id/lookup or the confirmation link `?t=`.
  if (email && !token) {
    return NextResponse.json(
      {
        error:
          "Email lookup moved. Use your confirmation link, or the order page form (POST lookup).",
      },
      { status: 400 },
    );
  }

  if (token) {
    const limited = rateLimit({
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

  const access = await authorizeOrderAccess(orderNumber, { token, email: null });
  if (!access.ok) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order: publicOrderView(access.order) });
}
