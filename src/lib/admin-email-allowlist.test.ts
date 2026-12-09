import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ADMIN_LOGIN_DENIED_MESSAGE,
  adminEmailAllowlist,
  adminEmailAllowlistConfigured,
  isAdminEmailAllowed,
} from "./admin-email-allowlist";

function withEnv(
  values: Record<string, string | undefined>,
  run: () => void,
) {
  const previous = new Map<string, string | undefined>();
  for (const key of Object.keys(values)) {
    previous.set(key, process.env[key]);
    const next = values[key];
    if (next === undefined) delete process.env[key];
    else process.env[key] = next;
  }
  try {
    run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

describe("admin email allowlist", () => {
  it("merges OWNER_EMAIL, ADMIN_ALLOWED_EMAILS, and ADMIN_EMAIL", () => {
    withEnv(
      {
        OWNER_EMAIL: " Owner@Example.com ",
        ADMIN_ALLOWED_EMAILS: "staff@example.com, other@example.com",
        ADMIN_EMAIL: "seed@example.com",
        NODE_ENV: "production",
      },
      () => {
        const list = adminEmailAllowlist();
        assert.ok(list);
        assert.deepEqual(
          [...list].sort(),
          [
            "other@example.com",
            "owner@example.com",
            "seed@example.com",
            "staff@example.com",
          ],
        );
        assert.equal(adminEmailAllowlistConfigured(), true);
        assert.equal(isAdminEmailAllowed("owner@example.com"), true);
        assert.equal(isAdminEmailAllowed("intruder@gmail.com"), false);
      },
    );
  });

  it("OWNER_EMAIL alone is enough for owner-only desk login", () => {
    withEnv(
      {
        OWNER_EMAIL: "me@gmail.com",
        ADMIN_ALLOWED_EMAILS: undefined,
        ADMIN_EMAIL: undefined,
        NODE_ENV: "production",
      },
      () => {
        assert.equal(isAdminEmailAllowed("me@gmail.com"), true);
        assert.equal(isAdminEmailAllowed("someoneelse@gmail.com"), false);
      },
    );
  });

  it("fails closed in production when no allowlist emails are set", () => {
    withEnv(
      {
        OWNER_EMAIL: undefined,
        ADMIN_ALLOWED_EMAILS: undefined,
        ADMIN_EMAIL: undefined,
        NODE_ENV: "production",
      },
      () => {
        assert.equal(adminEmailAllowlist(), null);
        assert.equal(adminEmailAllowlistConfigured(), false);
        assert.equal(isAdminEmailAllowed("anyone@example.com"), false);
      },
    );
  });

  it("fails open in non-production when allowlist is empty", () => {
    withEnv(
      {
        OWNER_EMAIL: undefined,
        ADMIN_ALLOWED_EMAILS: undefined,
        ADMIN_EMAIL: undefined,
        NODE_ENV: "development",
      },
      () => {
        assert.equal(isAdminEmailAllowed("local@example.com"), true);
      },
    );
  });

  it("exposes a generic denial message", () => {
    assert.match(ADMIN_LOGIN_DENIED_MESSAGE, /Google sign-in failed/i);
    assert.equal(ADMIN_LOGIN_DENIED_MESSAGE.includes("staff"), false);
    assert.equal(ADMIN_LOGIN_DENIED_MESSAGE.includes("allowlist"), false);
  });
});
