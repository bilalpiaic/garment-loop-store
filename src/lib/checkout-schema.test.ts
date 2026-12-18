import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkoutSchema } from "./checkout-schema";

const base = {
  fullName: "Test Buyer",
  email: "buyer@example.com",
  phone: "+923001234567",
  country: "PK",
  city: "Lahore",
  area: "Gulberg",
  address: "12 Test Street Lane",
  paymentMethod: "cod" as const,
  shippingMethodId: "standard",
  currency: "PKR" as const,
  items: [{ variantId: "var_1", quantity: 1 }],
};

describe("checkoutSchema bounds", () => {
  it("accepts a normal payload", () => {
    assert.equal(checkoutSchema.safeParse(base).success, true);
  });

  it("rejects oversized carts and quantities", () => {
    const tooManyItems = {
      ...base,
      items: Array.from({ length: 51 }, (_, i) => ({ variantId: `v${i}`, quantity: 1 })),
    };
    assert.equal(checkoutSchema.safeParse(tooManyItems).success, false);

    const tooMuchQty = { ...base, items: [{ variantId: "var_1", quantity: 100 }] };
    assert.equal(checkoutSchema.safeParse(tooMuchQty).success, false);
  });

  it("rejects oversized text fields", () => {
    const longName = { ...base, fullName: "x".repeat(201) };
    assert.equal(checkoutSchema.safeParse(longName).success, false);
  });
});
