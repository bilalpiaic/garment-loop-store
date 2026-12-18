import { NextResponse } from "next/server";
import {
  CUSTOMER_OAUTH_NEXT_COOKIE,
  CUSTOMER_OAUTH_STATE_COOKIE,
  buildGoogleAuthUrl,
  createOAuthState,
  customerGoogleOAuthConfigured,
  getGoogleOAuthConfig,
  hashOAuthState,
  OAUTH_STATE_TTL_MS,
  sanitizeOAuthNextPath,
} from "@/lib/google-oauth";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimit({
    key: clientKeyFromRequest(request, "customer-google-start"),
    limit: 30,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  if (!customerGoogleOAuthConfigured()) {
    return NextResponse.redirect(absoluteUrl("/account/login?error=google_not_configured"));
  }

  const incoming = new URL(request.url);
  const next = sanitizeOAuthNextPath(incoming.searchParams.get("next"));
  const state = createOAuthState();
  const config = getGoogleOAuthConfig("customer");
  const authUrl = buildGoogleAuthUrl(state, config);
  const response = NextResponse.redirect(authUrl);
  response.cookies.set(CUSTOMER_OAUTH_STATE_COOKIE, hashOAuthState(state), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });
  response.cookies.set(CUSTOMER_OAUTH_NEXT_COOKIE, next, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });
  return response;
}
