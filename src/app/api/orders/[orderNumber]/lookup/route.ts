import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeOrderAccess, publicOrderView } from "@/lib/order-access";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  email: z.string().trim().email().max(320),
});

/**
 * Guest email lookup (SEC-011): POST body keeps checkout email out of query strings
 * / access logs / Referer. Prefer access-token links (`?t=`) from confirmation email.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const { orderNumber } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Valid checkout email required." },
      { status: 400 },
    );
  }

  const email = parsed.data.email;
  const ipKey = clientKeyFromRequest(request, "order-email-lookup");
  const orderKey = `order-email-lookup:order:${orderNumber.toUpperCase()}`;

  for (const key of [ipKey, orderKey]) {
    const limited = rateLimit({
      key,
      limit: 8,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many lookup attempts. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }
  }

  const access = await authorizeOrderAccess(orderNumber, { email });
  if (!access.ok || access.source !== "email") {
    // Uniform 404 — do not reveal whether the order exists.
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order: publicOrderView(access.order) });
}
