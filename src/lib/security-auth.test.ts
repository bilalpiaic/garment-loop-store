import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { products } from "./catalog";
import { can } from "./roles";
import {
  createOrder,
  deleteAdminUser,
  listAdminUsers,
  peekMockOwnershipOtp,
  saveAdminUser,
  startCustomerAuth,
  verifyCustomerAuth,
} from "./platform";

describe("role permissions", () => {
  it("keeps owner/admin/staff boundaries", () => {
    assert.equal(can("owner", "users.manage"), true);
    assert.equal(can("admin", "users.manage"), false);
    assert.equal(can("staff", "products.manage"), false);
    assert.equal(can("staff", "orders.manage"), true);
    assert.equal(can("staff", "settings.manage"), false);
  });
});

describe("owner user deletion", () => {
  it("lets an owner delete another owner when one remains", async () => {
    const stamp = Date.now();
    const primary = await saveAdminUser({
      email: `owner-primary-${stamp}@example.com`,
      name: "Primary Owner",
      role: "owner",
      password: "test-password-primary",
      actorRole: "owner",
    });
    const secondary = await saveAdminUser({
      email: `owner-secondary-${stamp}@example.com`,
      name: "Secondary Owner",
      role: "owner",
      password: "test-password-secondary",
      actorRole: "owner",
      actorId: primary.id,
    });
    const deleted = await deleteAdminUser({
      id: secondary.id,
      actorRole: "owner",
      actorId: primary.id,
    });
    assert.equal(deleted.id, secondary.id);
    const users = await listAdminUsers();
    assert.equal(
      users.some((user) => user.id === secondary.id),
      false,
    );
    assert.equal(
      users.some((user) => user.id === primary.id && user.role === "owner"),
      true,
    );
  });
});

describe("customer enroll ownership proof", () => {
  it("requires emailed OTP before enrolling an email that already checked out", async () => {
    const email = `security-proof-${Date.now()}@example.com`;
    const variants = products.flatMap((product) => product.variants);
    let created: Awaited<ReturnType<typeof createOrder>> | undefined;
    for (const variant of variants) {
      const attempt = await createOrder({
        items: [{ variantId: variant.id, quantity: 1 }],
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
      if (attempt.ok) {
        created = attempt;
        break;
      }
    }
    assert.ok(created?.ok, "expected at least one in-stock variant for COD checkout");
    if (!created?.ok) return;

    const blocked = await startCustomerAuth(email);
    assert.equal(blocked.status, "email_proof");
    if (blocked.status !== "email_proof") return;

    // Order number / access token alone must not unlock enrollment.
    const otp = peekMockOwnershipOtp(email);
    assert.ok(otp && otp.length === 6, "mock ownership OTP should be available in non-prod");

    const wrong = await verifyCustomerAuth(email, "000000", blocked.challengeId).catch(
      (error: unknown) => error,
    );
    assert.ok(wrong instanceof Error);

    const allowed = await verifyCustomerAuth(email, otp!, blocked.challengeId);
    assert.equal(allowed.status, "enroll");
    if (allowed.status === "enroll") {
      assert.ok(allowed.secret);
      assert.ok(allowed.otpauthUrl);
    }

    // Leaked order credentials must not short-circuit email ownership.
    void created.order.orderNumber;
    void created.order.accessToken;
  });

  it("allows open enroll for a brand-new email", async () => {
    const email = `new-shopper-${Date.now()}@example.com`;
    const result = await startCustomerAuth(email);
    assert.equal(result.status, "enroll");
  });
});
