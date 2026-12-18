import { NextResponse } from "next/server";
import {
  activateCircularSubscription,
  markOrderPaid,
  markStripeWebhookEventProcessed,
  wasStripeWebhookEventProcessed,
} from "@/lib/platform";
import {
  circularSubscriptionIdFromStripeSession,
  constructStripeWebhookEvent,
  orderNumberFromStripeObject,
  stripeConfigured,
  stripeWebhookConfigured,
} from "@/lib/stripe";
import { stripeWebhookAction } from "@/lib/stripe-webhook";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Stripe webhook: checkout.session.completed / async payment + payment_intent.succeeded.
 * Configure endpoint to this URL and set STRIPE_WEBHOOK_SECRET.
 * When Stripe keys/secret are missing, responds safely without mutating orders.
 * markOrderPaid sends the order confirmation email once when payment flips to paid.
 * Processed event IDs are stored after successful handling for idempotent delivery.
 */
export async function POST(request: Request) {
  if (!stripeConfigured() || !stripeWebhookConfigured()) {
    return NextResponse.json(
      {
        received: true,
        noop: true,
        message: "Stripe webhook inactive — set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.",
      },
      { status: 200 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const payload = await request.text();
  const constructed = constructStripeWebhookEvent(payload, signature);
  if (!constructed.ok) {
    return NextResponse.json({ error: constructed.error }, { status: 400 });
  }

  const event = constructed.event;

  if (await wasStripeWebhookEventProcessed(event.id)) {
    return NextResponse.json({ received: true, duplicate: true, type: event.type });
  }

  try {
    const action = stripeWebhookAction(event, {
      orderNumberFromStripeObject,
      circularSubscriptionIdFromStripeSession,
    });

    switch (action.type) {
      case "mark_order_paid":
        await markOrderPaid(action.orderNumber, action.stripeId);
        break;
      case "activate_subscription": {
        const session = action.session;
        const stripeSubscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;
        const stripeCustomerId =
          typeof session.customer === "string" ? session.customer : session.customer?.id;
        await activateCircularSubscription(action.subscriptionId, {
          stripeSessionId: session.id,
          stripeSubscriptionId,
          stripeCustomerId,
        });
        break;
      }
      case "ignore":
        break;
      default: {
        const _exhaustive: never = action;
        void _exhaustive;
        break;
      }
    }

    await markStripeWebhookEventProcessed(event.id);
  } catch (error) {
    console.error("[stripe:webhook]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook handler failed." },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true, type: event.type });
}
