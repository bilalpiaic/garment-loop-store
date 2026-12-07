import type { Order } from "@/lib/order-model";
import {
  consumeOrderAccessGrant,
  getCustomerSession,
  getOrder,
  requireAdmin,
} from "@/lib/platform";
import { readOrderAccessCookie } from "@/lib/order-session";
import { emailsMatch, tokensMatch } from "@/lib/safe-equal";

export { emailsMatch, tokensMatch };

/** Strip secrets before returning an authorized order to a client. */
export function publicOrderView(order: Order): Omit<Order, "accessToken"> {
  const { accessToken, ...rest } = order;
  void accessToken;
  return rest;
}

export type OrderAccessSource = "token" | "grant" | "cookie" | "customer" | "admin";

/**
 * Authorize viewing a private order (SEC-011 / SEC-019).
 * Guest paths: opaque access token, short-lived grant, or HttpOnly cookie.
 * Email+orderNumber enumeration is intentionally not accepted.
 */
export async function authorizeOrderAccess(
  orderNumber: string,
  opts: {
    token?: string | null;
    grant?: string | null;
    /** @deprecated Ignored — email-only guest lookup removed (SEC-011). */
    email?: string | null;
  } = {},
): Promise<{ ok: true; order: Order; source: OrderAccessSource } | { ok: false }> {
  const order = await getOrder(orderNumber);
  if (!order) return { ok: false };

  if (tokensMatch(order.accessToken, opts.token ?? undefined)) {
    return { ok: true, order, source: "token" };
  }

  if (opts.grant?.trim()) {
    const consumed = await consumeOrderAccessGrant(orderNumber, opts.grant.trim());
    if (consumed.ok && tokensMatch(order.accessToken, consumed.accessToken)) {
      return { ok: true, order, source: "grant" };
    }
  }

  const cookieToken = await readOrderAccessCookie(orderNumber);
  if (tokensMatch(order.accessToken, cookieToken ?? undefined)) {
    return { ok: true, order, source: "cookie" };
  }

  const session = await getCustomerSession();
  if (session) {
    const owns =
      order.customerId === session.customer.id ||
      emailsMatch(order.customer.email, session.customer.email);
    if (owns) return { ok: true, order, source: "customer" };
  }

  try {
    await requireAdmin("orders.view");
    return { ok: true, order, source: "admin" };
  } catch {
    /* not admin */
  }

  return { ok: false };
}

export { orderAccessPath } from "@/lib/order-model";
