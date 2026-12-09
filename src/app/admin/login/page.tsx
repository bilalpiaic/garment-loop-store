import { Suspense } from "react";
import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { resolveSiteName } from "@/lib/brand";
import {
  adminGoogleOAuthConfigured,
  adminGoogleSignInEnforced,
} from "@/lib/google-oauth";
import { getAdminSession, getSettings } from "@/lib/platform";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin sign in",
};

export default async function AdminLoginPage() {
  const [session, settings] = await Promise.all([getAdminSession(), getSettings()]);
  if (session) redirect("/admin");
  const siteName = resolveSiteName(settings);
  const googleConfigured = adminGoogleOAuthConfigured();
  const googleEnforced = adminGoogleSignInEnforced();
  return (
    <div className="admin-login-stage">
      <div className="atelier-panel w-full max-w-md rounded-2xl p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.65)] sm:p-8">
        <p className="font-serif text-xl tracking-tight text-ink sm:text-2xl">{siteName}</p>
        <p className="section-kicker mt-1 text-champagne">Atelier desk</p>
        <h1 className="mt-4 font-serif text-2xl tracking-tight text-balance sm:text-3xl">
          Staff sign in
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Owners, admins, and staff use{" "}
          <span className="font-medium text-foreground">Google (Gmail) + authenticator 2FA</span>
          {googleEnforced ? "." : " when configured."} Shoppers sign in on the storefront with
          Google or an authenticator — without staff 2FA.
        </p>
        <div className="mt-6">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
            <AdminLoginForm
              googleConfigured={googleConfigured}
              googleEnforced={googleEnforced}
            />
          </Suspense>
        </div>
        <p className="mt-4 border-t border-champagne/20 pt-4 text-center text-sm text-muted-foreground">
          Looking for your orders?{" "}
          <Link
            href="/account/login"
            className="font-medium text-olive underline-offset-4 hover:underline"
          >
            Customer sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
