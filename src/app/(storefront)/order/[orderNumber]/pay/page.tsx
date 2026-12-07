import Link from "next/link";
import { redirect } from "next/navigation";
import { OrderGuestAccess } from "@/components/order-guest-access";
import { StripePayPage } from "@/components/stripe-pay-page";
import { Button } from "@/components/ui/button";
import { resolveSiteName } from "@/lib/brand";
import { authorizeOrderAccess, publicOrderView } from "@/lib/order-access";
import { getSettings } from "@/lib/platform";
import { cleanOrderPath, writeOrderAccessCookie } from "@/lib/order-session";
import { brandedPageMeta } from "@/lib/seo";
import { stripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export const generateMetadata = () => brandedPageMeta({
  title: "Pay with Stripe",
  description: "Complete your GarmentLoop payment.",
  path: "/order",
  index: false,
});

export default async function OrderPayPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ t?: string; g?: string; email?: string }>;
}) {
  const { orderNumber } = await params;
  const query = await searchParams;
  const settings = await getSettings();
  const siteName = resolveSiteName(settings);

  if (query.t || query.g) {
    const exchanged = await authorizeOrderAccess(orderNumber, {
      token: query.t,
      grant: query.g,
    });
    if (exchanged.ok && exchanged.order.accessToken) {
      await writeOrderAccessCookie(orderNumber, exchanged.order.accessToken);
      redirect(cleanOrderPath(orderNumber, "/pay"));
    }
  }

  const access = await authorizeOrderAccess(orderNumber, {});
  if (!access.ok) {
    return <OrderGuestAccess orderNumber={orderNumber} siteName={siteName} />;
  }
  const order = publicOrderView(access.order);
  const viewHref = cleanOrderPath(order.orderNumber);

  if (!stripeConfigured()) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="font-serif text-3xl">Stripe is not configured</h1>
        <p className="mt-3 text-muted-foreground">
          Set STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, or choose COD / bank
          transfer at checkout.
        </p>
        <Button className="mt-6" render={<Link href={viewHref} />}>
          View order
        </Button>
      </div>
    );
  }

  if (order.paymentMethod !== "stripe") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="font-serif text-3xl">No card payment due</h1>
        <p className="mt-3 text-muted-foreground">
          This order uses {order.paymentMethod.replace("_", " ")}.
        </p>
        <Button className="mt-6" render={<Link href={viewHref} />}>
          View order
        </Button>
      </div>
    );
  }

  return (
    <StripePayPage
      order={order}
      accessToken={access.order.accessToken}
      siteName={siteName}
    />
  );
}
