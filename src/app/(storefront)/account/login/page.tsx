import { Suspense } from "react";
import { CustomerLoginForm } from "@/components/account/customer-login-form";
import { getCustomerSession } from "@/lib/platform";
import { redirect } from "next/navigation";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Sign in",
  description: "Sign in to your GarmentLoop customer account with an email code.",
  path: "/account/login",
  index: false,
});

export default async function AccountLoginPage() {
  const session = await getCustomerSession();
  if (session) redirect("/account");
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="atelier-panel rounded-lg p-6 sm:p-8">
        <p className="section-kicker">Customer account</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
          Shoppers sign in with an email one-time code. Guest checkout still works without an account.
        </p>
        <div className="mt-8">
          <Suspense>
            <CustomerLoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
