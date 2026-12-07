import { CheckoutForm } from "@/components/checkout-form";
import { BeginCheckoutTracker } from "@/components/analytics/begin-checkout-tracker";
import { resolveSiteName } from "@/lib/brand";
import { getCustomerSession, getSettings } from "@/lib/platform";
import { brandedPageMeta } from "@/lib/seo";
import { stripeConfigured } from "@/lib/stripe";

export const generateMetadata = () =>
  brandedPageMeta({
    title: "Checkout",
    description: "Guest checkout with cash on delivery across Pakistan.",
    path: "/checkout",
    index: false,
  });

export default async function CheckoutPage() {
  const [session, settings] = await Promise.all([getCustomerSession(), getSettings()]);
  const defaultAddress = session?.addresses.find((item) => item.isDefault) ?? session?.addresses[0];
  const stripeEnabled = stripeConfigured();
  return (
    <div className="page-shell py-6 pb-28 sm:py-8 md:pb-10 lg:py-10">
      <p className="section-kicker">Checkout</p>
      <h1 className="mt-1 font-serif text-2xl tracking-tight sm:text-3xl lg:text-4xl">
        Place your order
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        {session
          ? "Account details filled in — guest checkout stays available if you sign out."
          : "Guest checkout · COD in Pakistan · bank transfer or card when available."}
      </p>
      <div className="mt-6 sm:mt-8">
        <BeginCheckoutTracker />
        <CheckoutForm
          stripeEnabled={stripeEnabled}
          storeName={resolveSiteName(settings)}
          defaults={
            session
              ? {
                  fullName: session.customer.fullName,
                  email: session.customer.email,
                  phone: session.customer.phone,
                  address: defaultAddress,
                }
              : undefined
          }
        />
      </div>
    </div>
  );
}
