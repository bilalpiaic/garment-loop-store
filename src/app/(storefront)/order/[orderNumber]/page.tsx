import Link from "next/link";
import { redirect } from "next/navigation";
import { OrderReceipt } from "@/components/order-receipt";
import { OrderGuestAccess } from "@/components/order-guest-access";
import { StripeOrderConfirm } from "@/components/stripe-order-confirm";
import { Button } from "@/components/ui/button";
import { authorizeOrderAccess, publicOrderView } from "@/lib/order-access";
import { emailConfigured, emailMode } from "@/lib/email";
import { resolveSiteName } from "@/lib/brand";
import { getSettings } from "@/lib/platform";
import {
  ORDER_COOKIE_MAX_AGE_SEC,
  cleanOrderPath,
  orderAccessCookieName,
  orderAccessCookiePath,
  writeOrderAccessCookie,
} from "@/lib/order-session";
import { resolveStoreWhatsApp } from "@/lib/whatsapp";
import { brandedPageMeta } from "@/lib/seo";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export const generateMetadata = () => brandedPageMeta({
  title: "Order confirmation",
  description: "GarmentLoop order confirmation.",
  path: "/order",
  index: false,
});

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{
    t?: string;
    g?: string;
    email?: string;
    stripe?: string;
    session_id?: string;
    payment_intent?: string;
    payment_intent_client_secret?: string;
    redirect_status?: string;
  }>;
}) {
  const { orderNumber } = await params;
  const query = await searchParams;
  const settings = await getSettings();
  const whatsappNumber = resolveStoreWhatsApp(settings.whatsapp, settings.chrome?.footerWhatsapp);
  const siteName = resolveSiteName(settings);
  const emailNote = emailConfigured()
    ? `A confirmation email was sent via ${emailMode()}.`
    : "Email provider not configured — confirmation was logged (mock). Set RESEND_API_KEY or SMTP_* for real delivery.";

  const paymentIntentId = query.payment_intent;
  const sessionId = query.session_id;
  const redirectStatus = query.redirect_status;

  // SEC-019: exchange URL secrets into HttpOnly cookies, then strip from the address bar.
  if (query.t || query.g) {
    const access = await authorizeOrderAccess(orderNumber, {
      token: query.t,
      grant: query.g,
    });
    if (access.ok && access.order.accessToken) {
      await writeOrderAccessCookie(orderNumber, access.order.accessToken);
      const next = new URLSearchParams();
      if (query.stripe) next.set("stripe", query.stripe);
      if (query.session_id) next.set("session_id", query.session_id);
      if (query.payment_intent) next.set("payment_intent", query.payment_intent);
      if (query.payment_intent_client_secret) {
        next.set("payment_intent_client_secret", query.payment_intent_client_secret);
      }
      if (query.redirect_status) next.set("redirect_status", query.redirect_status);
      const qs = next.toString();
      redirect(`${cleanOrderPath(orderNumber)}${qs ? `?${qs}` : ""}`);
    }
  }

  if (query.stripe === "success" && redirectStatus && redirectStatus !== "succeeded" && redirectStatus !== "pending") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="font-serif text-3xl">Payment not completed</h1>
        <p className="mt-3 text-muted-foreground">
          Stripe reported status “{redirectStatus}”. You can try again — your bag items are on the
          order if stock was reserved.
        </p>
        <Button className="mt-6" render={<Link href={cleanOrderPath(orderNumber, "/pay")} />}>
          Return to payment
        </Button>
      </div>
    );
  }

  if (
    query.stripe === "success" &&
    (sessionId || paymentIntentId) &&
    (!redirectStatus || redirectStatus === "succeeded" || redirectStatus === "pending")
  ) {
    const access = await authorizeOrderAccess(orderNumber, {});
    return (
      <StripeOrderConfirm
        orderNumber={orderNumber}
        sessionId={sessionId}
        paymentIntentId={paymentIntentId}
        initialOrder={access.ok ? publicOrderView(access.order) : null}
        whatsappNumber={whatsappNumber}
        siteName={siteName}
      />
    );
  }

  const access = await authorizeOrderAccess(orderNumber, {});

  if (access.ok) {
    // Ensure cookie is present for subsequent navigations (cookie/customer/admin).
    if (access.order.accessToken && (access.source === "token" || access.source === "grant" || access.source === "cookie")) {
      try {
        const jar = await cookies();
        if (!jar.get(orderAccessCookieName(orderNumber))?.value) {
          jar.set({
            name: orderAccessCookieName(orderNumber),
            value: access.order.accessToken,
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: orderAccessCookiePath(orderNumber),
            maxAge: ORDER_COOKIE_MAX_AGE_SEC,
          });
        }
      } catch {
        /* ignore cookie write failures in non-request contexts */
      }
    }
    return (
      <OrderReceipt
        order={publicOrderView(access.order)}
        emailNote={emailNote}
        recordPurchase
        whatsappNumber={whatsappNumber}
        siteName={siteName}
        autoOpenWhatsApp
      />
    );
  }

  return (
    <OrderGuestAccess
      orderNumber={orderNumber}
      recordPurchase
      whatsappNumber={whatsappNumber}
      siteName={siteName}
      autoOpenWhatsApp
    />
  );
}
