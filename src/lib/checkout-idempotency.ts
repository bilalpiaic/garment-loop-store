import { createHash } from "node:crypto";
import type { CheckoutCustomer, CheckoutItem, PaymentMethod } from "@/lib/order-model";

export type CheckoutIdempotencyRecord = {
  orderNumber: string;
  fingerprint: string;
  createdAt: string;
};

export type CheckoutFingerprintInput = {
  items: CheckoutItem[];
  customer: Pick<CheckoutCustomer, "email" | "fullName" | "phone" | "country" | "city" | "area" | "address" | "postalCode">;
  paymentMethod: PaymentMethod;
  currency: "PKR" | "USD";
  shippingMethodId: string;
  discountCode?: string;
};

/** Stable hash of the checkout payload so key reuse with different carts conflicts. */
export function checkoutFingerprint(input: CheckoutFingerprintInput) {
  const normalized = {
    items: [...input.items]
      .map((item) => ({
        variantId: item.variantId.trim(),
        quantity: Math.trunc(item.quantity),
      }))
      .sort((a, b) => a.variantId.localeCompare(b.variantId)),
    email: input.customer.email.trim().toLowerCase(),
    fullName: input.customer.fullName.trim(),
    phone: input.customer.phone.trim(),
    country: input.customer.country.trim(),
    city: input.customer.city.trim(),
    area: input.customer.area.trim(),
    address: input.customer.address.trim(),
    postalCode: input.customer.postalCode?.trim() ?? "",
    paymentMethod: input.paymentMethod,
    currency: input.currency,
    shippingMethodId: input.shippingMethodId.trim(),
    discountCode: input.discountCode?.trim().toUpperCase() ?? "",
  };
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export function normalizeIdempotencyKey(raw: string | undefined | null) {
  const key = raw?.trim() ?? "";
  if (!key) return null;
  if (key.length < 8 || key.length > 128) return null;
  if (!/^[A-Za-z0-9._:-]+$/.test(key)) return null;
  return key;
}
