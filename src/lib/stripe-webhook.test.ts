import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type Stripe from "stripe";
import {
  checkoutSessionIsPaid,
  isStripeEventProcessed,
  markStripeEventProcessed,
  stripeWebhookAction,
} from "./stripe-webhook";

const helpers = {
  orderNumberFromStripeObject: (obj: Stripe.Checkout.Session | Stripe.PaymentIntent) =>
    obj.metadata?.orderNumber ??
    ("client_reference_id" in obj ? obj.client_reference_id ?? undefined : undefined),
  circularSubscriptionIdFromStripeSession: (session: Stripe.Checkout.Session) =>
    session.metadata?.circularSubscriptionId || undefined,
};

describe("stripe-webhook paid gate", () => {
  it("treats only payment_status=paid as paid", () => {
    assert.equal(checkoutSessionIsPaid({ payment_status: "paid", status: "complete" }), true);
    assert.equal(checkoutSessionIsPaid({ payment_status: "unpaid", status: "complete" }), false);
    assert.equal(checkoutSessionIsPaid({ payment_status: "no_payment_required", status: "complete" }), false);
  });

  it("does not mark order paid on complete+unpaid checkout.session.completed", () => {
    const action = stripeWebhookAction(
      {
        id: "evt_1",
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_test",
            mode: "payment",
            status: "complete",
            payment_status: "unpaid",
            metadata: { orderNumber: "GL-0001" },
          },
        },
      },
      helpers,
    );
    assert.equal(action.type, "ignore");
  });

  it("marks order paid when checkout session is paid", () => {
    const action = stripeWebhookAction(
      {
        id: "evt_2",
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_paid",
            mode: "payment",
            status: "complete",
            payment_status: "paid",
            metadata: { orderNumber: "GL-0002" },
          },
        },
      },
      helpers,
    );
    assert.deepEqual(action, {
      type: "mark_order_paid",
      orderNumber: "GL-0002",
      stripeId: "cs_paid",
    });
  });

  it("marks order paid on async_payment_succeeded when paid", () => {
    const action = stripeWebhookAction(
      {
        id: "evt_3",
        type: "checkout.session.async_payment_succeeded",
        data: {
          object: {
            id: "cs_async",
            payment_status: "paid",
            metadata: { orderNumber: "GL-0003" },
          },
        },
      },
      helpers,
    );
    assert.equal(action.type, "mark_order_paid");
  });

  it("ignores async_payment_failed for paid transition", () => {
    const action = stripeWebhookAction(
      {
        id: "evt_4",
        type: "checkout.session.async_payment_failed",
        data: {
          object: {
            id: "cs_fail",
            payment_status: "unpaid",
            metadata: { orderNumber: "GL-0004" },
          },
        },
      },
      helpers,
    );
    assert.equal(action.type, "ignore");
  });

  it("marks order paid on payment_intent.succeeded", () => {
    const action = stripeWebhookAction(
      {
        id: "evt_5",
        type: "payment_intent.succeeded",
        data: {
          object: {
            id: "pi_1",
            status: "succeeded",
            metadata: { orderNumber: "GL-0005" },
          },
        },
      },
      helpers,
    );
    assert.deepEqual(action, {
      type: "mark_order_paid",
      orderNumber: "GL-0005",
      stripeId: "pi_1",
    });
  });
});

describe("stripe-webhook idempotency helpers", () => {
  it("records and detects processed event ids", () => {
    assert.equal(isStripeEventProcessed({}, "evt_a"), false);
    const next = markStripeEventProcessed({}, "evt_a", 1_700_000_000_000);
    assert.equal(isStripeEventProcessed(next, "evt_a"), true);
    assert.equal(isStripeEventProcessed(next, "evt_b"), false);
  });
});
