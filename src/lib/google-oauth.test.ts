import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  adminGoogleOAuthConfigured,
  adminGoogleSignInEnforced,
  createOAuthState,
  documentedGoogleRedirectUris,
  hashOAuthState,
  oauthStatesMatch,
} from "./google-oauth";
import { adminRoleRequiresMfa } from "./totp";

describe("google oauth helpers", () => {
  it("hashes and matches oauth state", () => {
    const state = createOAuthState();
    const digest = hashOAuthState(state);
    assert.equal(oauthStatesMatch(digest, state), true);
    assert.equal(oauthStatesMatch(digest, "other"), false);
    assert.equal(oauthStatesMatch(undefined, state), false);
  });

  it("documents production redirect URIs", () => {
    const uris = documentedGoogleRedirectUris();
    assert.ok(uris.includes("https://garmentloop.com/api/admin/oauth/google/callback"));
    assert.ok(uris.includes("http://localhost:43123/api/admin/oauth/google/callback"));
  });

  it("enforces Google sign-in in production even without credentials", () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    const prevAllow = process.env.ADMIN_ALLOW_PASSWORD_LOGIN;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.ADMIN_ALLOW_PASSWORD_LOGIN;
    process.env.NODE_ENV = "production";
    assert.equal(adminGoogleOAuthConfigured(), false);
    assert.equal(adminGoogleSignInEnforced(), true);

    process.env.NODE_ENV = "development";
    assert.equal(adminGoogleSignInEnforced(), false);

    process.env.GOOGLE_CLIENT_ID = "client.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    assert.equal(adminGoogleOAuthConfigured(), true);
    assert.equal(adminGoogleSignInEnforced(), true);

    process.env.ADMIN_ALLOW_PASSWORD_LOGIN = "1";
    assert.equal(adminGoogleSignInEnforced(), false);

    if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    if (prevAllow === undefined) delete process.env.ADMIN_ALLOW_PASSWORD_LOGIN;
    else process.env.ADMIN_ALLOW_PASSWORD_LOGIN = prevAllow;
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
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
    if (prev === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prev;
  });
});
