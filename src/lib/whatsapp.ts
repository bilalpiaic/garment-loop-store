import { formatMoney } from "@/lib/money";
import type { Order, PaymentMethod } from "@/lib/order-model";
import { site } from "@/lib/site";

/** Demo / .env.example placeholder — treat as unset on the storefront. */
export const WHATSAPP_PLACEHOLDER = "923001234567";

export function normalizeWhatsAppDigits(raw: string | null | undefined): string {
  return String(raw ?? "").replace(/\D/g, "");
}

/** True when a real store WhatsApp number is configured (not empty / placeholder). */
export function isWhatsAppConfigured(raw: string | null | undefined): boolean {
  const digits = normalizeWhatsAppDigits(raw);
  return Boolean(digits) && digits !== WHATSAPP_PLACEHOLDER;
}

export function resolveStoreWhatsApp(
  settingsWhatsapp?: string | null,
  chromeWhatsapp?: string | null,
  envFallback = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
): string {
  for (const candidate of [settingsWhatsapp, chromeWhatsapp, envFallback]) {
    if (isWhatsAppConfigured(candidate)) return normalizeWhatsAppDigits(candidate);
  }
  return "";
}

function paymentLabel(method: PaymentMethod): string {
  switch (method) {
    case "cod":
      return "Cash on delivery (COD)";
    case "bank_transfer":
      return "Bank transfer";
    case "card_demo":
      return "Card (demo)";
    case "stripe":
      return "Card / Stripe";
    default:
      return method;
  }
}

/** Rich order summary for wa.me — sent to the store number so the owner sees the order. */
export function buildOrderWhatsAppMessage(order: Order, siteName: string = site.name): string {
  const brand = siteName.trim() || site.name;
  const c = order.customer;
  const lines: string[] = [
    `*New ${brand} order* ${order.orderNumber}`,
    "",
    `*Customer*`,
    `Name: ${c.fullName}`,
    `Phone: ${c.phone || "—"}`,
    `Email: ${c.email || "—"}`,
    `Address: ${[c.address, c.area, c.city, c.country].filter(Boolean).join(", ")}`,
  ];
  if (c.postalCode) lines.push(`Postal: ${c.postalCode}`);
  if (c.notes) lines.push(`Notes: ${c.notes}`);

  lines.push("", `*Items*`);
  for (const item of order.items) {
    lines.push(
      `• ${item.productTitle} (${item.color} / ${item.size}) ×${item.quantity} — ${formatMoney(item.totalPkr, order.currency)}`,
    );
  }

  lines.push(
    "",
    `*Totals*`,
    `Subtotal: ${formatMoney(order.subtotalPkr, order.currency)}`,
    `Shipping${order.shippingLabel ? ` (${order.shippingLabel})` : ""}: ${
      order.shippingPkr === 0 ? "Free" : formatMoney(order.shippingPkr, order.currency)
    }`,
  );
  if (order.taxPkr) {
    lines.push(`Tax: ${formatMoney(order.taxPkr, order.currency)}`);
  }
  if (order.discountPkr) {
    lines.push(
      `Discount${order.discountCode ? ` (${order.discountCode})` : ""}: -${formatMoney(order.discountPkr, order.currency)}`,
    );
  }
  lines.push(
    `*Total: ${formatMoney(order.totalPkr, order.currency)}*`,
    "",
    `Payment: ${paymentLabel(order.paymentMethod)} · ${order.paymentStatus}`,
    `Status: ${order.status}`,
  );

  return lines.join("\n");
}

/**
 * Free-path owner notify: opens WhatsApp to the configured store number with a
 * prefilled order summary. No WhatsApp Business API / Twilio required.
 * Returns null when no number is configured (CTA should be hidden).
 */
export function whatsappOrderNotifyLink(
  order: Order,
  storeNumber: string | null | undefined,
  siteName: string = site.name,
): string | null {
  if (!isWhatsAppConfigured(storeNumber)) return null;
  const digits = normalizeWhatsAppDigits(storeNumber);
  const text = encodeURIComponent(buildOrderWhatsAppMessage(order, siteName));
  return `https://wa.me/${digits}?text=${text}`;
}
