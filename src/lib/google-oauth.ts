import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  ADMIN_OAUTH_STATE_COOKIE,
  CUSTOMER_OAUTH_NEXT_COOKIE,
  CUSTOMER_OAUTH_STATE_COOKIE,
} from "@/lib/identity";
import { siteOrigin } from "@/lib/seo";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
/** OpenID Connect UserInfo — `/v1` is required (bare `/userinfo` is a Google 404). */
export const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export {
  ADMIN_OAUTH_STATE_COOKIE,
  CUSTOMER_OAUTH_NEXT_COOKIE,
  CUSTOMER_OAUTH_STATE_COOKIE,
};
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export type GoogleOAuthAudience = "admin" | "customer";

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  audience: GoogleOAuthAudience;
};

export type GoogleUserInfo = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
};

/** True when both OAuth client credentials are present (free Google Cloud client). */
export function adminGoogleOAuthConfigured() {
  return Boolean(getGoogleOAuthConfig("admin"));
}

/** Same credentials power storefront Google sign-in. */
export function customerGoogleOAuthConfigured() {
  return Boolean(getGoogleOAuthConfig("customer"));
}

/**
 * Desk login fails closed without password-only access:
 * - Production: always enforced (Google + MFA), even before GOOGLE_CLIENT_* are set.
 * - Non-production: enforced once Google OAuth credentials exist.
 * Emergency override: ADMIN_ALLOW_PASSWORD_LOGIN=1 (still requires MFA by policy).
 */
export function adminGoogleSignInEnforced() {
  const raw = process.env.ADMIN_ALLOW_PASSWORD_LOGIN?.trim().toLowerCase();
  if (raw === "1" || raw === "true" || raw === "on") return false;
  if (process.env.NODE_ENV === "production") return true;
  return adminGoogleOAuthConfigured();
}

function defaultRedirectUri(audience: GoogleOAuthAudience) {
  if (audience === "customer") {
    return (
      process.env.GOOGLE_CUSTOMER_REDIRECT_URI?.trim() ||
      `${siteOrigin()}/api/auth/oauth/google/callback`
    );
  }
  return (
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${siteOrigin()}/api/admin/oauth/google/callback`
  );
}

export function getGoogleOAuthConfig(
  audience: GoogleOAuthAudience = "admin",
): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: defaultRedirectUri(audience),
    audience,
  };
}

export function createOAuthState() {
  return randomBytes(24).toString("hex");
}

export function hashOAuthState(state: string) {
  return createHash("sha256").update(state).digest("hex");
}

export function oauthStatesMatch(expectedHash: string | undefined, state: string) {
  if (!expectedHash || !state) return false;
  const actual = hashOAuthState(state);
  try {
    const left = Buffer.from(expectedHash);
    const right = Buffer.from(actual);
    return left.length === right.length && timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

/** Relative in-app path only — blocks open redirects after Google return. */
export function sanitizeOAuthNextPath(raw: string | null | undefined, fallback = "/account") {
  const value = (raw ?? "").trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("://")) {
    return fallback;
  }
  if (value.includes("\\") || /[\0\r\n]/.test(value)) return fallback;
  return value;
}

export function buildGoogleAuthUrl(
  state: string,
  config: GoogleOAuthConfig | null = getGoogleOAuthConfig("admin"),
) {
  if (!config) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required.");
  }
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "online",
    include_granted_scopes: "true",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode(
  code: string,
  config: GoogleOAuthConfig | null = getGoogleOAuthConfig("admin"),
) {
  if (!config) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required.");
  }
  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
  });
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const json = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    id_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!response.ok) {
    const detail = [json.error, json.error_description].filter(Boolean).join(": ");
    console.error("[google-oauth] token exchange failed", {
      status: response.status,
      audience: config.audience,
      detail: detail || undefined,
    });
    throw new Error(detail || "Google token exchange failed.");
  }
  if (!json.access_token) {
    throw new Error(json.error || "Google did not return an access token.");
  }
  return json;
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
  const response = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    console.error("[google-oauth] userinfo failed", {
      status: response.status,
      url: GOOGLE_USERINFO_URL,
    });
    throw new Error("Could not load Google account profile.");
  }
  const json = (await response.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
  };
  const email = json.email?.trim().toLowerCase();
  const sub = json.sub?.trim();
  if (!email || !sub) {
    throw new Error("Google account is missing email.");
  }
  const emailVerified =
    json.email_verified === true || json.email_verified === "true";
  return {
    sub,
    email,
    emailVerified,
    name: json.name?.trim() || undefined,
  };
}

/** Authorized redirect URIs to register in Google Cloud Console (admin + customer). */
export function documentedGoogleRedirectUris() {
  return [
    "https://garmentloop.com/api/admin/oauth/google/callback",
    "https://www.garmentloop.com/api/admin/oauth/google/callback",
    "http://localhost:43123/api/admin/oauth/google/callback",
    "https://garmentloop.com/api/auth/oauth/google/callback",
    "https://www.garmentloop.com/api/auth/oauth/google/callback",
    "http://localhost:43123/api/auth/oauth/google/callback",
  ];
}
