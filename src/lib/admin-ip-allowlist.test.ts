import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertAdminIpAllowed, adminIpAllowlist } from "./admin-ip-allowlist";

describe("adminIpAllowlist", () => {
  it("fails open when unset", () => {
    const prev = process.env.ADMIN_IP_ALLOWLIST;
    const prevHops = process.env.TRUSTED_PROXY_HOPS;
    delete process.env.ADMIN_IP_ALLOWLIST;
    process.env.TRUSTED_PROXY_HOPS = "1";
    assert.equal(adminIpAllowlist(), null);
    const req = new Request("https://garmentloop.com/admin", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });
    assert.equal(assertAdminIpAllowed(req).ok, true);
    if (prev === undefined) delete process.env.ADMIN_IP_ALLOWLIST;
    else process.env.ADMIN_IP_ALLOWLIST = prev;
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
  });

  it("rejects IPs outside the allowlist using trusted-hop resolution", () => {
    const prev = process.env.ADMIN_IP_ALLOWLIST;
    const prevHops = process.env.TRUSTED_PROXY_HOPS;
    process.env.ADMIN_IP_ALLOWLIST = "203.0.113.10,2001:db8::1";
    process.env.TRUSTED_PROXY_HOPS = "1";
    // spoofed leftmost + real client appended by Apache
    const bad = new Request("https://garmentloop.com/api/admin/login", {
      headers: { "x-forwarded-for": "203.0.113.10, 198.51.100.1" },
    });
    const result = assertAdminIpAllowed(bad);
    assert.equal(result.ok, false);
    assert.equal(result.ip, "198.51.100.1");

    const good = new Request("https://garmentloop.com/admin", {
      headers: { "x-forwarded-for": "198.51.100.1, 203.0.113.10" },
    });
    assert.equal(assertAdminIpAllowed(good).ok, true);
    if (prev === undefined) delete process.env.ADMIN_IP_ALLOWLIST;
    else process.env.ADMIN_IP_ALLOWLIST = prev;
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
  });
});
