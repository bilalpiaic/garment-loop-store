import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { issueUploadToken } from "@/lib/upload-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Issue a short-lived signed token for guest review photo uploads. */
export async function POST(request: Request) {
  try {
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "upload-token"),
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many upload token requests. Try again later." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }

    const issued = issueUploadToken();
    return NextResponse.json({
      token: issued.token,
      expiresAt: issued.expiresAt,
      expiresInSec: issued.expiresInSec,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
