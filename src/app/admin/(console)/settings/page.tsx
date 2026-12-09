import { Forbidden, loadAdminPage } from "@/lib/admin-page";
import { getSettings, persistenceInfo } from "@/lib/platform";
import { DEFAULT_WAREHOUSES } from "@/lib/identity";
import { SettingsForm } from "@/components/admin/admin-forms";
import { emailConfigured, emailMode } from "@/lib/email";
import { easypostConfigured, easypostFromAddress } from "@/lib/easypost";
import { taxProviderConfigured, taxProviderName } from "@/lib/tax";
import { stripeConfigured, stripeWebhookConfigured } from "@/lib/stripe";

export const metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const access = await loadAdminPage("settings.manage");
  if (access.forbidden) return <Forbidden />;
  const settings = await getSettings();
  const warehouses = settings.warehouses?.length ? settings.warehouses : DEFAULT_WAREHOUSES;
  const mail = emailMode();
  const persistence = persistenceInfo();
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Store</p>
        <h1 className="mt-1 font-serif text-3xl">Settings</h1>
      </div>
      <section className="admin-card p-5 text-sm">
        <h2 className="font-serif text-2xl">Integrations</h2>
        <p className="mt-2 text-muted-foreground">
          Read-only status of optional services. Your catalog, orders, customers, settings, and
          Navbar &amp; Footer already save to the database below — this panel is not a form.
        </p>
        <ul className="mt-4 space-y-3 text-muted-foreground">
          <li>
            <span className="text-foreground">Database:</span>{" "}
            {persistence.mysql
              ? "Connected (MySQL) — admin edits persist in platform_state."
              : persistence.neon
                ? "Connected (Postgres/Neon) — admin edits persist in platform_state."
                : `Demo mode (${persistence.mode}) — no database; changes stay on this server only.`}
          </li>
          <li>
            <span className="text-foreground">Email:</span>{" "}
            {emailConfigured()
              ? `Connected (${mail}) — OTP and order emails send for real.`
              : "Not connected — OTP/order emails print to the server log until Resend/SMTP keys are set."}
          </li>
          <li>
            <span className="text-foreground">Stripe cards:</span>{" "}
            {stripeConfigured()
              ? "Connected — card / wallet checkout available."
              : "Not connected — COD and bank transfer still work."}
          </li>
          <li>
            <span className="text-foreground">Stripe webhooks:</span>{" "}
            {stripeWebhookConfigured()
              ? "Connected — payment events update orders."
              : "Not connected — optional until card payments go live."}
          </li>
          <li>
            <span className="text-foreground">EasyPost shipping:</span>{" "}
            {easypostConfigured() && easypostFromAddress()
              ? "Connected — live carrier rates at checkout."
              : "Not connected — using built-in zone shipping rates."}
          </li>
          <li>
            <span className="text-foreground">Tax engine:</span>{" "}
            {taxProviderConfigured()
              ? `Connected (${taxProviderName()}).`
              : "Local rules (PK / GCC / intl estimates) — Avalara/TaxJar optional."}
          </li>
          <li>
            <span className="text-foreground">ERP sync:</span> Not connected — export orders CSV
            from Analytics if you need a spreadsheet.
          </li>
          <li>
            <span className="text-foreground">WhatsApp order notify:</span> Free{" "}
            <code className="text-xs">wa.me</code> deep links (no paid Cloud/Business API) — owner
            order alert plus thank-you to the buyer’s checkout phone. Set the owner number below,
            under Navbar &amp; Footer, or via <code className="text-xs">WHATSAPP_OWNER_PHONE</code>.
            Owner CTA hides when empty; customer CTA needs a checkout phone.
          </li>
        </ul>
      </section>
      <SettingsForm settings={{ ...settings, warehouses }} />
    </div>
  );
}
