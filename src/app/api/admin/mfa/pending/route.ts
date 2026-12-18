import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { getPendingAdminMfaSetup, getPendingAdminMfaVerify } from "@/lib/platform";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Resume MFA verify/setup after Google OAuth redirect (uses gl_admin_mfa cookie). */
export async function GET(request: Request) {
  try {
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "admin-mfa-pending"),
      limit: 40,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many attempts. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }

    const setup = await getPendingAdminMfaSetup();
    if (setup) {
      return NextResponse.json({ purpose: "setup" as const, ...setup });
    }
    const verify = await getPendingAdminMfaVerify();
    if (verify) {
      return NextResponse.json({ purpose: "verify" as const, ...verify });
    }
    return NextResponse.json({ purpose: null });
  } catch (error) {
    return errorResponse(error);
  }
}
