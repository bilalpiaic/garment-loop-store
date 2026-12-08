import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertAdminIpAllowed, adminIpAllowlist } from "./admin-ip-allowlist";

describe("adminIpAllowlist", () => {
  it("fails open when unset", () => {
    const prev = process.env.ADMIN_IP_ALLOWLIST;
    delete process.env.ADMIN_IP_ALLOWLIST;
    assert.equal(adminIpAllowlist(), null);
    const req = new Request("https://garmentloop.com/admin", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });
    assert.equal(assertAdminIpAllowed(req).ok, true);
    if (prev === undefined) delete process.env.ADMIN_IP_ALLOWLIST;
    else process.env.ADMIN_IP_ALLOWLIST = prev;
  });

  it("rejects IPs outside the allowlist", () => {
    const prev = process.env.ADMIN_IP_ALLOWLIST;
    process.env.ADMIN_IP_ALLOWLIST = "203.0.113.10,2001:db8::1";
    const bad = new Request("https://garmentloop.com/api/admin/login", {
      headers: { "x-forwarded-for": "198.51.100.1" },
    });
    const result = assertAdminIpAllowed(bad);
    assert.equal(result.ok, false);
    const good = new Request("https://garmentloop.com/admin", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    assert.equal(assertAdminIpAllowed(good).ok, true);
    if (prev === undefined) delete process.env.ADMIN_IP_ALLOWLIST;
    else process.env.ADMIN_IP_ALLOWLIST = prev;
  });
});
