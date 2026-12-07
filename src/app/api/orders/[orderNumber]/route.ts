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

  // Email-only lookups are easier to probe — rate-limit more tightly.
  if (email && !token) {
    const limited = rateLimit({
      key: clientKeyFromRequest(request, "order-email-lookup"),
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many lookup attempts. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }
  }

  const access = await authorizeOrderAccess(orderNumber, { token, email });
  if (!access.ok) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order: publicOrderView(access.order) });
}
