import { Suspense } from "react";
import { CustomerLoginForm } from "@/components/account/customer-login-form";
import { resolveSiteName } from "@/lib/brand";
import { customerGoogleOAuthConfigured } from "@/lib/google-oauth";
import { getCustomerSession, getSettings } from "@/lib/platform";
import { redirect } from "next/navigation";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
  title: "Sign in",
  description: "Sign in to your GarmentLoop customer account with Google or an authenticator app.",
  path: "/account/login",
  index: false,
});

export default async function AccountLoginPage() {
  const [session, settings] = await Promise.all([getCustomerSession(), getSettings()]);
  if (session) redirect("/account");
  const siteName = resolveSiteName(settings);
  const googleConfigured = customerGoogleOAuthConfigured();
  return (
    <div className="mx-auto max-w-md px-4 py-8 pb-28 sm:py-16 md:pb-16">
      <div className="atelier-panel rounded-lg p-4 sm:p-8">
        <p className="section-kicker">Customer account</p>
        <h1 className="mt-2 font-serif text-[1.75rem] tracking-tight sm:text-4xl">Sign in</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Continue with Google, or use a free authenticator app. Guest checkout still works without
          an account.
        </p>
        <div className="mt-8">
          <Suspense>
            <CustomerLoginForm siteName={siteName} googleConfigured={googleConfigured} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
