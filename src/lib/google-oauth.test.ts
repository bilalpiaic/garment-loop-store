import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GOOGLE_USERINFO_URL,
  adminGoogleOAuthConfigured,
  adminGoogleSignInEnforced,
  createOAuthState,
  customerGoogleOAuthConfigured,
  documentedGoogleRedirectUris,
  getGoogleOAuthConfig,
  hashOAuthState,
  oauthStatesMatch,
  sanitizeOAuthNextPath,
} from "./google-oauth";
import { adminRoleRequiresMfa } from "./totp";

function setNodeEnv(value: string | undefined) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = value;
}

describe("google oauth helpers", () => {
  it("uses the OpenID Connect v1 userinfo endpoint", () => {
    assert.equal(GOOGLE_USERINFO_URL, "https://openidconnect.googleapis.com/v1/userinfo");
  });

  it("hashes and matches oauth state", () => {
    const state = createOAuthState();
    const digest = hashOAuthState(state);
    assert.equal(oauthStatesMatch(digest, state), true);
    assert.equal(oauthStatesMatch(digest, "other"), false);
    assert.equal(oauthStatesMatch(undefined, state), false);
  });

  it("documents production redirect URIs for admin and customer", () => {
    const uris = documentedGoogleRedirectUris();
    assert.ok(uris.includes("https://garmentloop.com/api/admin/oauth/google/callback"));
    assert.ok(uris.includes("http://localhost:43123/api/admin/oauth/google/callback"));
    assert.ok(uris.includes("https://garmentloop.com/api/auth/oauth/google/callback"));
    assert.ok(uris.includes("http://localhost:43123/api/auth/oauth/google/callback"));
  });

  it("sanitizes post-login next paths", () => {
    assert.equal(sanitizeOAuthNextPath("/account/orders"), "/account/orders");
    assert.equal(sanitizeOAuthNextPath("//evil.com"), "/account");
    assert.equal(sanitizeOAuthNextPath("https://evil.com"), "/account");
    assert.equal(sanitizeOAuthNextPath("/\\evil"), "/account");
    assert.equal(sanitizeOAuthNextPath(null, "/shop"), "/shop");
  });

  it("uses separate redirect URIs per audience", () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    const prevAdmin = process.env.GOOGLE_REDIRECT_URI;
    const prevCustomer = process.env.GOOGLE_CUSTOMER_REDIRECT_URI;
    process.env.GOOGLE_CLIENT_ID = "client.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    delete process.env.GOOGLE_REDIRECT_URI;
    delete process.env.GOOGLE_CUSTOMER_REDIRECT_URI;

    const admin = getGoogleOAuthConfig("admin");
    const customer = getGoogleOAuthConfig("customer");
    assert.ok(admin);
    assert.ok(customer);
    assert.match(admin.redirectUri, /\/api\/admin\/oauth\/google\/callback$/);
    assert.match(customer.redirectUri, /\/api\/auth\/oauth\/google\/callback$/);
    assert.notEqual(admin.redirectUri, customer.redirectUri);

    if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    if (prevAdmin === undefined) delete process.env.GOOGLE_REDIRECT_URI;
    else process.env.GOOGLE_REDIRECT_URI = prevAdmin;
    if (prevCustomer === undefined) delete process.env.GOOGLE_CUSTOMER_REDIRECT_URI;
    else process.env.GOOGLE_CUSTOMER_REDIRECT_URI = prevCustomer;
  });

  it("enforces Google sign-in in production even without credentials", () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    const prevAllow = process.env.ADMIN_ALLOW_PASSWORD_LOGIN;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.ADMIN_ALLOW_PASSWORD_LOGIN;
    setNodeEnv("production");
    assert.equal(adminGoogleOAuthConfigured(), false);
    assert.equal(customerGoogleOAuthConfigured(), false);
    assert.equal(adminGoogleSignInEnforced(), true);

    setNodeEnv("development");
    assert.equal(adminGoogleSignInEnforced(), false);

    process.env.GOOGLE_CLIENT_ID = "client.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    assert.equal(adminGoogleOAuthConfigured(), true);
    assert.equal(customerGoogleOAuthConfigured(), true);
    assert.equal(adminGoogleSignInEnforced(), true);

    process.env.ADMIN_ALLOW_PASSWORD_LOGIN = "1";
    assert.equal(adminGoogleSignInEnforced(), false);

    if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    if (prevAllow === undefined) delete process.env.ADMIN_ALLOW_PASSWORD_LOGIN;
    else process.env.ADMIN_ALLOW_PASSWORD_LOGIN = prevAllow;
    setNodeEnv(prevEnv);
  });
});

describe("adminRoleRequiresMfa", () => {
  it("includes staff when policy is on", () => {
    const prev = process.env.NODE_ENV;
    const flag = process.env.ADMIN_MFA_REQUIRED;
    process.env.ADMIN_MFA_REQUIRED = "1";
    assert.equal(adminRoleRequiresMfa("owner"), true);
    assert.equal(adminRoleRequiresMfa("admin"), true);
    assert.equal(adminRoleRequiresMfa("staff"), true);
    process.env.ADMIN_MFA_REQUIRED = "0";
    assert.equal(adminRoleRequiresMfa("staff"), false);
    if (flag === undefined) delete process.env.ADMIN_MFA_REQUIRED;
    else process.env.ADMIN_MFA_REQUIRED = flag;
    setNodeEnv(prev);
  });
});
