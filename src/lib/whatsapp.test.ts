import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Order } from "@/lib/order-model";
import {
  buildCustomerThankYouMessage,
  buildOrderWhatsAppMessage,
  isWhatsAppConfigured,
  normalizeWhatsAppDigits,
  resolveStoreWhatsApp,
  whatsappCustomerThankYouLink,
  whatsappOrderNotifyLink,
} from "@/lib/whatsapp";

const sampleOrder = {
  id: "ord_1",
  orderNumber: "GL-0042",
  status: "received",
  paymentMethod: "cod",
  paymentStatus: "pending",
  currency: "PKR",
  subtotalPkr: 4500,
  shippingPkr: 300,
  shippingLabel: "Lahore",
  taxPkr: 0,
  discountPkr: 0,
  totalPkr: 4800,
  createdAt: new Date().toISOString(),
  items: [
    {
      variantId: "v1",
      productId: "p1",
      productTitle: "Atelier Jacket",
      color: "Olive",
      size: "M",
      quantity: 1,
      unitPricePkr: 4500,
      totalPkr: 4500,
      slug: "atelier-jacket",
      image: "/uploads/atelier.jpg",
    },
  ],
  customer: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "03001234567",
    address: "12 Canal Rd",
    area: "Gulberg",
    city: "Lahore",
    country: "PK",
    postalCode: "54000",
    notes: "",
  },
} as unknown as Order;

describe("whatsapp helpers", () => {
  it("normalizes digits and rejects placeholder", () => {
    assert.equal(normalizeWhatsAppDigits("+92 300-1234567"), "923001234567");
    assert.equal(isWhatsAppConfigured("923001234567"), false);
    assert.equal(isWhatsAppConfigured("923007842960"), true);
  });

  it("builds owner notify wa.me with buyer + items + total", () => {
    const msg = buildOrderWhatsAppMessage(sampleOrder, "GarmentLoop");
    assert.match(msg, /New GarmentLoop order/);
    assert.match(msg, /GL-0042/);
    assert.match(msg, /Ayesha Khan/);
    assert.match(msg, /03001234567/);
    assert.match(msg, /Atelier Jacket/);
    assert.match(msg, /Cash on delivery/);

    const link = whatsappOrderNotifyLink(sampleOrder, "923007842960", "GarmentLoop");
    assert.ok(link);
    assert.match(link!, /^https:\/\/wa\.me\/923007842960\?text=/);
    assert.ok(link!.includes(encodeURIComponent("GL-0042")));
    assert.equal(whatsappOrderNotifyLink(sampleOrder, "", "GarmentLoop"), null);
  });

  it("builds customer thank-you wa.me to checkout phone", () => {
    const msg = buildCustomerThankYouMessage(sampleOrder, "GarmentLoop");
    assert.match(msg, /Thank you for ordering from \*GarmentLoop\*/);
    assert.match(msg, /Ayesha/);
    assert.match(msg, /GL-0042/);
    assert.match(msg, /Atelier Jacket/);

    const link = whatsappCustomerThankYouLink(sampleOrder, "GarmentLoop");
    assert.ok(link);
    assert.match(link!, /^https:\/\/wa\.me\/03001234567\?text=/);
    assert.ok(decodeURIComponent(link!).includes("Thank you for ordering"));
  });

  it("resolveStoreWhatsApp prefers settings over env", () => {
    assert.equal(
      resolveStoreWhatsApp("923111111111", "923222222222", "923333333333"),
      "923111111111",
    );
    assert.equal(resolveStoreWhatsApp("", "923222222222", "923333333333"), "923222222222");
    assert.equal(resolveStoreWhatsApp("", "", "923333333333"), "923333333333");
    assert.equal(resolveStoreWhatsApp("", "", "923001234567"), "");
  });
});
