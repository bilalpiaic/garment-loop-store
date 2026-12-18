import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import { evaluateRateLimit, rateLimit, resetRateLimitBuckets } from "./rate-limit";
import { cardDemoAllowed, rejectCardDemoIfDisallowed } from "./card-demo";
import { demoFallbackAllowed } from "./db-policy";
import { adminMfaRequiredByPolicy } from "./totp";
import { emailsMatch, tokensMatch } from "./safe-equal";
import { publicCustomer } from "./public-identity";
import { sealSecret, openSecret, totpSealKeyConfigured } from "./secret-box";
import { dbInventoryActive, mysqlInventoryActive } from "./mysql-inventory";

function setNodeEnv(value: string | undefined) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = value;
}

describe("rateLimit", () => {
  beforeEach(() => resetRateLimitBuckets());

  it("allows up to the limit then blocks (async memory backend)", async () => {
    const key = "test:ip";
    for (let i = 0; i < 3; i += 1) {
      const result = await rateLimit({ key, limit: 3, windowMs: 60_000, now: 1_000 + i });
      assert.equal(result.ok, true);
    }
    const blocked = await rateLimit({ key, limit: 3, windowMs: 60_000, now: 1_010 });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.ok(blocked.retryAfterSec >= 1);
  });

  it("evaluateRateLimit is pure and sliding-window correct", () => {
    const first = evaluateRateLimit({
      timestamps: [],
      limit: 2,
      windowMs: 1_000,
      now: 100,
    });
    assert.equal(first.ok, true);
    const second = evaluateRateLimit({
      timestamps: first.timestamps,
      limit: 2,
      windowMs: 1_000,
      now: 150,
    });
    assert.equal(second.ok, true);
    const third = evaluateRateLimit({
      timestamps: second.timestamps,
      limit: 2,
      windowMs: 1_000,
      now: 200,
    });
    assert.equal(third.ok, false);
  });
});

describe("cardDemo", () => {
  it("rejects card_demo when disallowed", () => {
    const prev = process.env.NODE_ENV;
    const allow = process.env.ALLOW_CARD_DEMO;
    setNodeEnv("production");
    delete process.env.ALLOW_CARD_DEMO;
    delete process.env.NEXT_PUBLIC_ALLOW_CARD_DEMO;
    assert.equal(cardDemoAllowed(), false);
    assert.match(rejectCardDemoIfDisallowed("card_demo") ?? "", /disabled/i);
    assert.equal(rejectCardDemoIfDisallowed("cod"), null);
    setNodeEnv(prev);
    if (allow === undefined) delete process.env.ALLOW_CARD_DEMO;
    else process.env.ALLOW_CARD_DEMO = allow;
  });
});

describe("dbPolicy", () => {
  it("disallows demo fallback in production by default", () => {
    const prev = process.env.NODE_ENV;
    const flag = process.env.ALLOW_DEMO_FALLBACK;
    setNodeEnv("production");
    delete process.env.ALLOW_DEMO_FALLBACK;
    assert.equal(demoFallbackAllowed(), false);
    process.env.ALLOW_DEMO_FALLBACK = "1";
    assert.equal(demoFallbackAllowed(), true);
    setNodeEnv(prev);
    if (flag === undefined) delete process.env.ALLOW_DEMO_FALLBACK;
    else process.env.ALLOW_DEMO_FALLBACK = flag;
  });
});

describe("adminMfaRequiredByPolicy", () => {
  it("defaults on in production", () => {
    const prev = process.env.NODE_ENV;
    const flag = process.env.ADMIN_MFA_REQUIRED;
    setNodeEnv("production");
    delete process.env.ADMIN_MFA_REQUIRED;
    assert.equal(adminMfaRequiredByPolicy(), true);
    process.env.ADMIN_MFA_REQUIRED = "0";
    assert.equal(adminMfaRequiredByPolicy(), false);
    setNodeEnv(prev);
    if (flag === undefined) delete process.env.ADMIN_MFA_REQUIRED;
    else process.env.ADMIN_MFA_REQUIRED = flag;
  });
});

describe("safeEqual helpers", () => {
  it("matches tokens and emails safely", () => {
    assert.equal(tokensMatch("abc", "abc"), true);
    assert.equal(tokensMatch("abc", "abd"), false);
    assert.equal(emailsMatch("A@B.com", "a@b.com"), true);
    assert.equal(emailsMatch("a@b.com", "other@b.com"), false);
  });
});

describe("publicCustomer", () => {
  it("strips totp secrets", () => {
    const view = publicCustomer({
      id: "cus_1",
      email: "a@example.com",
      createdAt: new Date().toISOString(),
      totpSecret: "SUPERSECRET",
      totpEnabled: true,
      totpBackupHashes: ["hash"],
      googleSub: "google-sub-1",
    });
    assert.equal(view.totpEnabled, true);
    assert.equal(view.googleLinked, true);
    assert.equal("totpSecret" in view, false);
    assert.equal("totpBackupHashes" in view, false);
    assert.equal("googleSub" in view, false);
  });
});

describe("secretBox", () => {
  it("round-trips sealed secrets and accepts legacy plaintext", () => {
    const sealed = sealSecret("hello-totp");
    assert.match(sealed, /^gl1\./);
    assert.equal(openSecret(sealed), "hello-totp");
    assert.equal(openSecret("legacy-plain"), "legacy-plain");
  });

  it("fails loudly in production without TOTP_ENCRYPTION_KEY or AUTH_SECRET", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevTotp = process.env.TOTP_ENCRYPTION_KEY;
    const prevAuth = process.env.AUTH_SECRET;
    const prevAdmin = process.env.ADMIN_PASSWORD;
    setNodeEnv("production");
    delete process.env.TOTP_ENCRYPTION_KEY;
    delete process.env.AUTH_SECRET;
    delete process.env.ADMIN_PASSWORD;
    assert.equal(totpSealKeyConfigured(), false);
    assert.throws(() => sealSecret("x"), /TOTP_ENCRYPTION_KEY|AUTH_SECRET/);
    process.env.AUTH_SECRET = "test-auth-secret-for-unit";
    assert.equal(totpSealKeyConfigured(), true);
    assert.match(sealSecret("x"), /^gl1\./);
    setNodeEnv(prevEnv);
    if (prevTotp === undefined) delete process.env.TOTP_ENCRYPTION_KEY;
    else process.env.TOTP_ENCRYPTION_KEY = prevTotp;
    if (prevAuth === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = prevAuth;
    if (prevAdmin === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevAdmin;
  });
});

describe("db inventory helpers", () => {
  it("reports inactive when no durable DB is configured", () => {
    assert.equal(mysqlInventoryActive(), false);
    assert.equal(dbInventoryActive(), false);
  });
});
