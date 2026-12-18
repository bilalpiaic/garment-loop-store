import { NextResponse } from "next/server";
import { z } from "zod";
import { requestGuestOrderLink } from "@/lib/platform";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  email: z.string().trim().email().max(320),
});

/**
 * SEC-011: guest recovery without enumeration.
 * Always returns the same message. When email matches, emails a short-lived grant link.
 * Does not return order PII in the HTTP response.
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
  const emailKey = `order-email-lookup:email:${email.toLowerCase()}`;

  for (const key of [ipKey, orderKey, emailKey]) {
    const limited = await rateLimit({
      key,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many lookup attempts. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }
  }

  const result = await requestGuestOrderLink(orderNumber, email);
  return NextResponse.json({ ok: true, message: result.message });
}
