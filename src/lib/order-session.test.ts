import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleanOrderPath,
  createOrderAccessGrant,
  grantIsFresh,
  orderAccessCookieName,
} from "./order-session-shared";

describe("order session helpers (SEC-019)", () => {
  it("builds clean paths without query secrets", () => {
    assert.equal(cleanOrderPath("GL-0001"), "/order/GL-0001");
    assert.equal(cleanOrderPath("GL-0001", "/pay"), "/order/GL-0001/pay");
  });

  it("issues grants that expire", () => {
    const now = Date.parse("2026-01-01T00:00:00.000Z");
    const grant = createOrderAccessGrant("GL-0001", now);
    assert.equal(grant.orderNumber, "GL-0001");
    assert.equal(grantIsFresh(grant, now + 1000), true);
    assert.equal(grantIsFresh(grant, now + 49 * 60 * 60 * 1000), false);
  });

  it("sanitizes cookie names", () => {
    assert.match(orderAccessCookieName("GL-0001"), /^gl_oa_GL-0001$/);
  });
});
