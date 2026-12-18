import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_OAUTH_STATE_COOKIE,
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  oauthStatesMatch,
} from "@/lib/google-oauth";
import { ADMIN_MFA_COOKIE } from "@/lib/identity";
import { loginAdminWithGoogle } from "@/lib/platform";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const MFA_COOKIE_MAX_AGE_SEC = 10 * 60;

function attachMfaCookie(response: NextResponse, challengeId: string) {
  response.cookies.set(ADMIN_MFA_COOKIE, challengeId, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MFA_COOKIE_MAX_AGE_SEC,
  });
}

async function loginRedirect(
  step: "mfa" | "setup" | "error",
  error?: string,
  challengeId?: string,
) {
  const url = new URL(absoluteUrl("/admin/login"));
  if (step === "error") {
    url.searchParams.set("error", error || "google_sign_in_failed");
  } else {
    url.searchParams.set("step", step);
  }
  const response = NextResponse.redirect(url);
  response.cookies.delete(ADMIN_OAUTH_STATE_COOKIE);
  if (challengeId) {
    attachMfaCookie(response, challengeId);
  }
  const jar = await cookies();
  jar.delete(ADMIN_OAUTH_STATE_COOKIE);
  return response;
}

export async function GET(request: Request) {
  const limited = await rateLimit({
    key: clientKeyFromRequest(request, "admin-google-callback"),
    limit: 30,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) {
    return loginRedirect("error", "too_many_attempts");
  }

  const incoming = new URL(request.url);
  const oauthError = incoming.searchParams.get("error");
  if (oauthError) {
    return loginRedirect("error", "google_denied");
  }

  const code = incoming.searchParams.get("code")?.trim();
  const state = incoming.searchParams.get("state")?.trim();
  if (!code || !state) {
    return loginRedirect("error", "google_invalid_response");
  }

  const jar = await cookies();
  const stateCookie = jar.get(ADMIN_OAUTH_STATE_COOKIE)?.value;
  if (!oauthStatesMatch(stateCookie, state)) {
    return loginRedirect("error", "google_state_mismatch");
  }

  try {
    const tokens = await exchangeGoogleCode(code);
    const identity = await fetchGoogleUserInfo(tokens.access_token!);
    const result = await loginAdminWithGoogle(identity);

    if ("mfaRequired" in result && result.mfaRequired) {
      return loginRedirect("mfa", undefined, result.challengeId);
    }
    if ("mfaSetupRequired" in result && result.mfaSetupRequired) {
      return loginRedirect("setup", undefined, result.challengeId);
    }

    const done = NextResponse.redirect(absoluteUrl("/admin"));
    done.cookies.delete(ADMIN_OAUTH_STATE_COOKIE);
    jar.delete(ADMIN_OAUTH_STATE_COOKIE);
    return done;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Message may already include a reason= code from loginAdminWithGoogle; never log emails.
    console.error("[admin-google-callback]", message.slice(0, 200));
    // Always generic to the browser — do not distinguish allowlist miss vs unknown staff.
    return loginRedirect("error", "google_sign_in_failed");
  }
}
