import type Stripe from "stripe";

/** Whether a Checkout Session confirms funds captured / owed as paid. */
export function checkoutSessionIsPaid(session: {
  payment_status?: string | null;
  status?: string | null;
}) {
  return session.payment_status === "paid";
}

/** Subscription checkout may complete with paid or no_payment_required. */
export function checkoutSessionSubscriptionReady(session: {
  payment_status?: string | null;
  status?: string | null;
}) {
  if (session.status !== "complete") return false;
  const status = session.payment_status;
  return status === "paid" || status === "no_payment_required";
}

export type StripeWebhookAction =
  | { type: "mark_order_paid"; orderNumber: string; stripeId: string }
  | { type: "activate_subscription"; subscriptionId: string; session: Stripe.Checkout.Session }
  | { type: "ignore"; reason: string };

/**
 * Decide what to do for a verified Stripe event (pure; no I/O).
 * Orders are marked paid only on confirmed paid / succeeded payment statuses.
 */
export function stripeWebhookAction(
  event: { id: string; type: string; data: { object: unknown } },
  helpers: {
    orderNumberFromStripeObject: (
      object: Stripe.Checkout.Session | Stripe.PaymentIntent,
    ) => string | undefined;
    circularSubscriptionIdFromStripeSession: (session: Stripe.Checkout.Session) => string | undefined;
  },
): StripeWebhookAction {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode === "subscription" || session.metadata?.circularSubscriptionId) {
        const subscriptionId = helpers.circularSubscriptionIdFromStripeSession(session);
        if (subscriptionId && checkoutSessionSubscriptionReady(session)) {
          return { type: "activate_subscription", subscriptionId, session };
        }
        return { type: "ignore", reason: "subscription_not_ready" };
      }
      if (checkoutSessionIsPaid(session)) {
        const orderNumber = helpers.orderNumberFromStripeObject(session);
        if (orderNumber) {
          return { type: "mark_order_paid", orderNumber, stripeId: session.id };
        }
        return { type: "ignore", reason: "missing_order_number" };
      }
      return { type: "ignore", reason: "checkout_not_paid" };
    }
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (!checkoutSessionIsPaid(session)) {
        return { type: "ignore", reason: "async_not_paid" };
      }
      const orderNumber = helpers.orderNumberFromStripeObject(session);
      if (!orderNumber) return { type: "ignore", reason: "missing_order_number" };
      return { type: "mark_order_paid", orderNumber, stripeId: session.id };
    }
    case "checkout.session.async_payment_failed":
      return { type: "ignore", reason: "async_payment_failed" };
    case "payment_intent.succeeded": {
      const intent = event.data.object as Stripe.PaymentIntent;
      if (intent.status !== "succeeded") {
        return { type: "ignore", reason: "intent_not_succeeded" };
      }
      const orderNumber = helpers.orderNumberFromStripeObject(intent);
      if (!orderNumber) return { type: "ignore", reason: "missing_order_number" };
      return { type: "mark_order_paid", orderNumber, stripeId: intent.id };
    }
    case "payment_intent.payment_failed":
      return { type: "ignore", reason: "payment_intent_failed" };
    default:
      return { type: "ignore", reason: "unhandled_type" };
  }
}

const MAX_PROCESSED_EVENTS = 2_000;
const PROCESSED_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/** Record / prune processed Stripe event ids in platform_state. */
export function pruneProcessedStripeEvents(
  map: Record<string, string>,
  now = Date.now(),
): Record<string, string> {
  const cutoff = now - PROCESSED_TTL_MS;
  const entries = Object.entries(map).filter(([, at]) => {
    const ts = Date.parse(at);
    return Number.isFinite(ts) && ts >= cutoff;
  });
  entries.sort((a, b) => Date.parse(a[1]!) - Date.parse(b[1]!));
  const trimmed = entries.slice(Math.max(0, entries.length - MAX_PROCESSED_EVENTS));
  return Object.fromEntries(trimmed);
}

export function isStripeEventProcessed(map: Record<string, string> | undefined, eventId: string) {
  return Boolean(map?.[eventId]);
}

export function markStripeEventProcessed(
  map: Record<string, string> | undefined,
  eventId: string,
  now = Date.now(),
) {
  const next = { ...(map ?? {}), [eventId]: new Date(now).toISOString() };
  return pruneProcessedStripeEvents(next, now);
}
