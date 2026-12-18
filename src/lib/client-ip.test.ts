import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  clientIpFromForwardedFor,
  clientIpFromRequest,
  parseForwardedFor,
  trustCfConnectingIp,
  trustedProxyHops,
} from "./client-ip";

describe("client-ip", () => {
  const keys = ["TRUSTED_PROXY_HOPS", "TRUST_CF_CONNECTING_IP"] as const;
  const prev: Record<string, string | undefined> = {};

  afterEach(() => {
    for (const key of keys) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
      delete prev[key];
    }
  });

  function setEnv(key: (typeof keys)[number], value: string | undefined) {
    prev[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  it("defaults to one trusted proxy hop", () => {
    setEnv("TRUSTED_PROXY_HOPS", undefined);
    assert.equal(trustedProxyHops(), 1);
  });

  it("uses the rightmost untrusted hop (single Apache proxy appends client)", () => {
    // spoofed + real client appended by Apache
    assert.equal(clientIpFromForwardedFor(["198.51.100.1", "203.0.113.9"], 1), "203.0.113.9");
    // only the appended client
    assert.equal(clientIpFromForwardedFor(["203.0.113.9"], 1), "203.0.113.9");
    // Cloudflare + Apache (2 trusted appenders)
    assert.equal(
      clientIpFromForwardedFor(["198.51.100.1", "203.0.113.50", "104.16.0.1"], 2),
      "203.0.113.50",
    );
  });

  it("ignores spoofed leftmost X-Forwarded-For under default hops", () => {
    setEnv("TRUSTED_PROXY_HOPS", "1");
    setEnv("TRUST_CF_CONNECTING_IP", undefined);
    const spoofed = new Request("https://garmentloop.com/", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.99" },
    });
    assert.equal(clientIpFromRequest(spoofed), "203.0.113.99");
  });

  it("uses CF-Connecting-IP only when explicitly enabled", () => {
    setEnv("TRUST_CF_CONNECTING_IP", undefined);
    setEnv("TRUSTED_PROXY_HOPS", "1");
    const req = new Request("https://garmentloop.com/", {
      headers: {
        "cf-connecting-ip": "203.0.113.77",
        "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      },
    });
    assert.equal(trustCfConnectingIp(), false);
    // hops=1 → rightmost untrusted = 10.0.0.1 (last hop)
    assert.equal(clientIpFromRequest(req), "10.0.0.1");

    setEnv("TRUST_CF_CONNECTING_IP", "1");
    assert.equal(trustCfConnectingIp(), true);
    assert.equal(clientIpFromRequest(req), "203.0.113.77");
  });

  it("falls back to X-Real-IP when XFF is absent", () => {
    setEnv("TRUSTED_PROXY_HOPS", "1");
    setEnv("TRUST_CF_CONNECTING_IP", undefined);
    const req = new Request("https://garmentloop.com/", {
      headers: { "x-real-ip": "203.0.113.5" },
    });
    assert.equal(clientIpFromRequest(req), "203.0.113.5");
  });

  it("parses forwarded-for lists", () => {
    assert.deepEqual(parseForwardedFor(" a , b "), ["a", "b"]);
    assert.deepEqual(parseForwardedFor(null), []);
  });
});
