import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  CUSTOMER_OAUTH_NEXT_COOKIE,
  CUSTOMER_OAUTH_STATE_COOKIE,
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  getGoogleOAuthConfig,
  oauthStatesMatch,
  sanitizeOAuthNextPath,
} from "@/lib/google-oauth";
import { PlatformError, loginCustomerWithGoogle } from "@/lib/platform";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

async function loginRedirect(error?: string) {
  const url = new URL(absoluteUrl("/account/login"));
  if (error) url.searchParams.set("error", error);
  const response = NextResponse.redirect(url);
  response.cookies.delete(CUSTOMER_OAUTH_STATE_COOKIE);
  response.cookies.delete(CUSTOMER_OAUTH_NEXT_COOKIE);
  const jar = await cookies();
  jar.delete(CUSTOMER_OAUTH_STATE_COOKIE);
  jar.delete(CUSTOMER_OAUTH_NEXT_COOKIE);
  return response;
}

export async function GET(request: Request) {
  const limited = await rateLimit({
    key: clientKeyFromRequest(request, "customer-google-callback"),
    limit: 40,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) {
    return loginRedirect("too_many_attempts");
  }

  const incoming = new URL(request.url);
  const oauthError = incoming.searchParams.get("error");
  if (oauthError) {
    return loginRedirect("google_denied");
  }

  const code = incoming.searchParams.get("code")?.trim();
  const state = incoming.searchParams.get("state")?.trim();
  if (!code || !state) {
    return loginRedirect("google_invalid_response");
  }

  const jar = await cookies();
  const stateCookie = jar.get(CUSTOMER_OAUTH_STATE_COOKIE)?.value;
  if (!oauthStatesMatch(stateCookie, state)) {
    return loginRedirect("google_state_mismatch");
  }

  const next = sanitizeOAuthNextPath(jar.get(CUSTOMER_OAUTH_NEXT_COOKIE)?.value);

  try {
    const config = getGoogleOAuthConfig("customer");
    if (!config) {
      return loginRedirect("google_not_configured");
    }
    const tokens = await exchangeGoogleCode(code, config);
    const identity = await fetchGoogleUserInfo(tokens.access_token!);
    await loginCustomerWithGoogle(identity);

    const done = NextResponse.redirect(absoluteUrl(next));
    done.cookies.delete(CUSTOMER_OAUTH_STATE_COOKIE);
    done.cookies.delete(CUSTOMER_OAUTH_NEXT_COOKIE);
    jar.delete(CUSTOMER_OAUTH_STATE_COOKIE);
    jar.delete(CUSTOMER_OAUTH_NEXT_COOKIE);
    return done;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[customer-google-callback]", message);
    if (error instanceof PlatformError && error.status === 403) {
      return loginRedirect("google_account_blocked");
    }
    return loginRedirect("google_sign_in_failed");
  }
}
