import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { products } from "./catalog";
import {
  checkoutFingerprint,
  normalizeIdempotencyKey,
} from "./checkout-idempotency";
import { createOrder } from "./platform";

describe("checkout idempotency", () => {
  it("normalizes and rejects weak keys", () => {
    assert.equal(normalizeIdempotencyKey("  abcdefgh  "), "abcdefgh");
    assert.equal(normalizeIdempotencyKey("short"), null);
    assert.equal(normalizeIdempotencyKey("bad key!"), null);
  });

  it("fingerprints are stable for the same payload", () => {
    const base = {
      items: [{ variantId: "v1", quantity: 2 }],
      customer: {
        email: "A@Example.com",
        fullName: "Ada",
        phone: "03001234567",
        country: "PK",
        city: "Lahore",
        area: "Gulberg",
        address: "12 Test Street",
      },
      paymentMethod: "cod" as const,
      currency: "PKR" as const,
      shippingMethodId: "pk-standard",
    };
    const a = checkoutFingerprint(base);
    const b = checkoutFingerprint({
      ...base,
      items: [{ quantity: 2, variantId: "v1" }],
      customer: { ...base.customer, email: "a@example.com" },
    });
    assert.equal(a, b);
    const c = checkoutFingerprint({
      ...base,
      items: [{ variantId: "v1", quantity: 3 }],
    });
    assert.notEqual(a, c);
  });

  it("reuses the same order for duplicate idempotency keys", async () => {
    const variant = products.flatMap((product) => product.variants).find((item) => item.stock > 2);
    assert.ok(variant, "expected an in-stock variant");
    const key = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const input = {
      items: [{ variantId: variant.id, quantity: 1 }],
      customer: {
        fullName: "Idempotency Tester",
        email: `idem-${Date.now()}@example.com`,
        phone: "+923001112233",
        country: "PK",
        city: "Lahore",
        area: "Gulberg",
        address: "12 Test Street",
      },
      paymentMethod: "cod" as const,
      currency: "PKR" as const,
      shippingMethodId: "pk-standard",
      idempotencyKey: key,
    };
    const first = await createOrder(input);
    assert.equal(first.ok, true);
    if (!first.ok) return;
    const second = await createOrder(input);
    assert.equal(second.ok, true);
    if (!second.ok) return;
    assert.equal(second.reused, true);
    assert.equal(second.order.orderNumber, first.order.orderNumber);

    const conflict = await createOrder({
      ...input,
      items: [{ variantId: variant.id, quantity: 2 }],
    });
    assert.equal(conflict.ok, false);
  });
});
