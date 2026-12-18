import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeOrderAccess } from "@/lib/order-access";
import {
  ORDER_COOKIE_MAX_AGE_SEC,
  orderAccessCookieName,
  orderAccessCookiePath,
} from "@/lib/order-session";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().trim().min(16).max(128).optional(),
  grant: z.string().trim().min(16).max(128).optional(),
});

/**
 * SEC-019: exchange a body token/grant into an HttpOnly cookie (no long-lived URL secrets).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const { orderNumber } = await context.params;
  const limited = await rateLimit({
    key: clientKeyFromRequest(request, "order-session"),
    limit: 40,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success || (!parsed.data.token && !parsed.data.grant)) {
    return NextResponse.json(
      { error: "Provide a confirmation token or grant." },
      { status: 400 },
    );
  }

  const access = await authorizeOrderAccess(orderNumber, {
    token: parsed.data.token,
    grant: parsed.data.grant,
  });
  if (!access.ok || !access.order.accessToken) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const response = NextResponse.json({ ok: true, orderNumber: access.order.orderNumber });
  response.cookies.set({
    name: orderAccessCookieName(access.order.orderNumber),
    value: access.order.accessToken,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: orderAccessCookiePath(access.order.orderNumber),
    maxAge: ORDER_COOKIE_MAX_AGE_SEC,
  });
  return response;
}
