import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertTrustedMutationOrigin,
  originIsTrusted,
  trustedOriginHosts,
} from "./trusted-origin";

describe("trustedOrigin", () => {
  it("trusts garmentloop apex and www", () => {
    const hosts = trustedOriginHosts();
    assert.ok(hosts.includes("garmentloop.com"));
    assert.ok(hosts.includes("www.garmentloop.com"));
    assert.equal(originIsTrusted("https://garmentloop.com"), true);
    assert.equal(originIsTrusted("https://evil.example"), false);
  });

  it("rejects cross-site mutating API posts", () => {
    const req = new Request("https://garmentloop.com/api/admin/login", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const result = assertTrustedMutationOrigin(req);
    assert.equal(result.ok, false);
  });

  it("allows Stripe webhook without Origin", () => {
    const req = new Request("https://garmentloop.com/api/stripe/webhook", {
      method: "POST",
    });
    assert.equal(assertTrustedMutationOrigin(req).ok, true);
  });

  it("allows trusted Origin on admin login", () => {
    const req = new Request("https://garmentloop.com/api/admin/login", {
      method: "POST",
      headers: { origin: "https://garmentloop.com" },
    });
    assert.equal(assertTrustedMutationOrigin(req).ok, true);
  });

  it("rejects Sec-Fetch-Site cross-site mutations", () => {
    const req = new Request("https://garmentloop.com/api/checkout", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    assert.equal(assertTrustedMutationOrigin(req).ok, false);
  });

  it("allows Sec-Fetch-Site same-origin without Origin header", () => {
    const req = new Request("https://garmentloop.com/api/admin/products", {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    });
    assert.equal(assertTrustedMutationOrigin(req).ok, true);
  });
});
