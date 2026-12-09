export type PaymentMethod = "cod" | "bank_transfer" | "card_demo" | "stripe";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

export type CheckoutItem = {
  variantId: string;
  quantity: number;
};

export type CheckoutCustomer = {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  area: string;
  address: string;
  /** Optional; useful for EasyPost rates and Stripe wallets/BNPL. */
  postalCode?: string;
  notes?: string;
};

export type OrderLine = {
  variantId: string;
  productId: string;
  productTitle: string;
  slug: string;
  color: string;
  size: string;
  image: string;
  quantity: number;
  unitPricePkr: number;
  totalPkr: number;
};

export type OrderTaxSource = "local" | "avalara" | "taxjar";

/** Tax metadata persisted on Order (demo) and mirrored in platform_state.orderTaxMeta (MySQL/Neon). */
export type OrderTaxMeta = {
  taxSource: OrderTaxSource;
  taxLabel: string;
  taxNote?: string;
  taxTransactionId?: string;
  taxCommittedAt?: string;
};

export type Order = {
  orderNumber: string;
  createdAt: string;
  updatedAt?: string;
  customerId?: string;
  customer: CheckoutCustomer;
  items: OrderLine[];
  subtotalPkr: number;
  shippingPkr: number;
  taxPkr?: number;
  discountPkr?: number;
  totalPkr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  currency: "PKR" | "USD";
  shippingMethodId?: string;
  shippingLabel?: string;
  trackingNumber?: string;
  courier?: string;
  notes?: string;
  discountCode?: string;
  stripeSessionId?: string;
  /** Reused across pay-page reloads to avoid duplicate charges. */
  stripePaymentIntentId?: string;
  /** Opaque capability token for guest order confirmation / pay links. */
  accessToken?: string;
  taxSource?: OrderTaxSource;
  taxLabel?: string;
  taxNote?: string;
  taxTransactionId?: string;
  taxCommittedAt?: string;
};

export {
  buildCustomerThankYouMessage,
  buildOrderWhatsAppMessage,
  isWhatsAppConfigured,
  normalizeWhatsAppDigits,
  resolveStoreWhatsApp,
  whatsappCustomerThankYouLink,
  whatsappOrderNotifyLink,
  whatsappOrderNotifyLink as whatsappOrderLink,
} from "@/lib/whatsapp";

/**
 * Guest confirmation / pay URL.
 * Prefer short-lived grant ids (`g`) over long-lived access tokens (`t`) in URLs (SEC-019).
 * After first load the app exchanges into an HttpOnly cookie and redirects to a clean path.
 */
export function orderAccessPath(
  orderNumber: string,
  accessTokenOrGrant?: string,
  suffix = "",
  opts?: { grant?: boolean },
) {
  const base = `/order/${encodeURIComponent(orderNumber)}${suffix}`;
  if (!accessTokenOrGrant) return base;
  const join = base.includes("?") ? "&" : "?";
  const key = opts?.grant ? "g" : "t";
  return `${base}${join}${key}=${encodeURIComponent(accessTokenOrGrant)}`;
}
