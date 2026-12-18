import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SECURITY_HEADERS,
  applySecurityHeaders,
  buildContentSecurityPolicy,
  createCspNonce,
} from "./security-headers";

describe("security-headers CSP", () => {
  it("creates a non-empty nonce", () => {
    const a = createCspNonce();
    const b = createCspNonce();
    assert.ok(a.length > 8);
    assert.notEqual(a, b);
  });

  it("uses nonce + strict-dynamic and drops unsafe-inline / neon.tech for scripts", () => {
    const csp = buildContentSecurityPolicy("test-nonce", { isDev: false });
    assert.match(csp, /script-src[^;]*'nonce-test-nonce'/);
    assert.match(csp, /script-src[^;]*'strict-dynamic'/);
    assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
    assert.doesNotMatch(csp, /neon\.tech/);
    assert.match(csp, /https:\/\/js\.stripe\.com/);
    assert.match(csp, /https:\/\/www\.googletagmanager\.com/);
    assert.match(csp, /https:\/\/connect\.facebook\.net/);
    assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  });

  it("allows unsafe-eval only in development", () => {
    const prod = buildContentSecurityPolicy("n", { isDev: false });
    const dev = buildContentSecurityPolicy("n", { isDev: true });
    assert.doesNotMatch(prod, /'unsafe-eval'/);
    assert.match(dev, /'unsafe-eval'/);
  });

  it("applies baseline headers and optional CSP", () => {
    const map = new Map<string, string>();
    applySecurityHeaders({
      set(name, value) {
        map.set(name, value);
      },
    });
    assert.equal(map.has("Content-Security-Policy"), false);
    assert.ok(SECURITY_HEADERS.every((header) => map.get(header.key) === header.value));

    applySecurityHeaders(
      {
        set(name, value) {
          map.set(name, value);
        },
      },
      { nonce: "abc", isDev: false },
    );
    assert.match(map.get("Content-Security-Policy") ?? "", /'nonce-abc'/);
  });
});
