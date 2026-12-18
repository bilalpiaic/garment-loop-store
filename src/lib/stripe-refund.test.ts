import assert from "node:assert/strict";
import { describe, it, afterEach } from "node:test";
import type { Order } from "./order-model";
import { refundStripePaymentForOrder } from "./stripe";

function baseOrder(overrides: Partial<Order> = {}): Order {
  return {
    orderNumber: "GL-1001",
    createdAt: new Date().toISOString(),
    customer: {
      fullName: "Test Buyer",
      email: "buyer@example.com",
      phone: "03001234567",
      address: "1 Test St",
      area: "Gulberg",
      city: "Lahore",
      country: "PK",
    },
    items: [],
    subtotalPkr: 1000,
    shippingPkr: 0,
    totalPkr: 1000,
    paymentMethod: "cod",
    paymentStatus: "paid",
    status: "delivered",
    currency: "PKR",
    ...overrides,
  };
}

describe("refundStripePaymentForOrder", () => {
  const prevSecret = process.env.STRIPE_SECRET_KEY;
  const prevPub = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = prevSecret;
    if (prevPub === undefined) delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = prevPub;
  });

  it("skips non-Stripe payments (soft-local path)", async () => {
    const result = await refundStripePaymentForOrder(baseOrder({ paymentMethod: "cod" }));
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.mode, "skipped");
      assert.match(result.reason, /Non-Stripe/i);
    }
  });

  it("skips Stripe method when Stripe keys are unset", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    const result = await refundStripePaymentForOrder(
      baseOrder({ paymentMethod: "stripe", stripePaymentIntentId: "pi_test" }),
    );
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.mode, "skipped");
      assert.match(result.reason, /not configured/i);
    }
  });

  it("fails closed when Stripe is configured but PI is missing", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_placeholder";
    const result = await refundStripePaymentForOrder(
      baseOrder({ paymentMethod: "stripe", stripePaymentIntentId: undefined }),
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /payment intent/i);
  });
});
