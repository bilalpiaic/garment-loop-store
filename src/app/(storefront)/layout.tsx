import { headers } from "next/headers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CatalogProvider } from "@/components/catalog-provider";
import { ConsentBanner } from "@/components/consent-banner";
import { NewsletterInvite } from "@/components/newsletter-invite";
import { WhatsAppFab } from "@/components/whatsapp-fab";
import { StorefrontAnalytics } from "@/components/analytics/storefront-analytics";
import { WebVitalsReporter } from "@/components/web-vitals-reporter";
import { resolveSiteName } from "@/lib/brand";
import { getCustomerSession, getPublishedCatalog, getSettings } from "@/lib/platform";
import { resolveStoreWhatsApp } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [catalog, session, settings, headerStore] = await Promise.all([
    getPublishedCatalog(),
    getCustomerSession(),
    getSettings(),
    headers(),
  ]);
  const chrome = settings.chrome;
  const siteName = resolveSiteName(settings);
  const whatsapp = resolveStoreWhatsApp(settings.whatsapp, chrome?.footerWhatsapp);
  const nonce = headerStore.get("x-nonce") ?? undefined;
  return (
    <CatalogProvider catalog={catalog}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>
      <SiteHeader customerEmail={session?.customer.email} chrome={chrome} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter categories={catalog.categories} chrome={chrome} />
      <WhatsAppFab whatsapp={whatsapp} siteName={siteName} />
      <ConsentBanner />
      <NewsletterInvite />
      <StorefrontAnalytics nonce={nonce} />
      <WebVitalsReporter />
    </CatalogProvider>
  );
}
