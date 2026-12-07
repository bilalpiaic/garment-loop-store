import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { products } from "./catalog";
import { can } from "./roles";
import { createOrder, startCustomerAuth } from "./platform";

describe("role permissions", () => {
  it("keeps owner/admin/staff boundaries", () => {
    assert.equal(can("owner", "users.manage"), true);
    assert.equal(can("admin", "users.manage"), false);
    assert.equal(can("staff", "products.manage"), false);
    assert.equal(can("staff", "orders.manage"), true);
    assert.equal(can("staff", "settings.manage"), false);
  });
});

describe("customer enroll proof", () => {
  it("requires order proof before enrolling an email that already checked out", async () => {
    const variantId = products[0]!.variants[0]!.id;
    const email = `security-proof-${Date.now()}@example.com`;
    const created = await createOrder({
      items: [{ variantId, quantity: 1 }],
      customer: {
        fullName: "Security Tester",
        email,
        phone: "+923001112233",
        country: "PK",
        city: "Lahore",
        area: "Gulberg",
        address: "12 Test Street",
      },
      paymentMethod: "cod",
      currency: "PKR",
      shippingMethodId: "pk-standard",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const blocked = await startCustomerAuth(email);
    assert.equal(blocked.status, "proof_required");

    const allowed = await startCustomerAuth(email, {
      orderNumber: created.order.orderNumber,
      accessToken: created.order.accessToken,
    });
    assert.equal(allowed.status, "enroll");
    if (allowed.status === "enroll") {
      assert.ok(allowed.secret);
      assert.ok(allowed.otpauthUrl);
    }
  });

  it("allows open enroll for a brand-new email", async () => {
    const email = `new-shopper-${Date.now()}@example.com`;
    const result = await startCustomerAuth(email);
    assert.equal(result.status, "enroll");
  });
});
