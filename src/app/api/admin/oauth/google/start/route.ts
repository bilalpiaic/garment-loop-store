import { NextResponse } from "next/server";
import {
  ADMIN_OAUTH_STATE_COOKIE,
  adminGoogleOAuthConfigured,
  buildGoogleAuthUrl,
  createOAuthState,
  hashOAuthState,
  OAUTH_STATE_TTL_MS,
} from "@/lib/google-oauth";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimit({
    key: clientKeyFromRequest(request, "admin-google-start"),
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  if (!adminGoogleOAuthConfigured()) {
    return NextResponse.redirect(absoluteUrl("/admin/login?error=google_not_configured"));
  }

  const state = createOAuthState();
  const authUrl = buildGoogleAuthUrl(state);
  const response = NextResponse.redirect(authUrl);
  response.cookies.set(ADMIN_OAUTH_STATE_COOKIE, hashOAuthState(state), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });
  return response;
}
