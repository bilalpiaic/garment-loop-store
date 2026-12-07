import { Button } from "@/components/ui/button";
import { resolveSiteName } from "@/lib/brand";
import { getSettings } from "@/lib/platform";
import { isWhatsAppConfigured, resolveStoreWhatsApp } from "@/lib/whatsapp";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
  title: "Contact",
  description: "Reach GarmentLoop on WhatsApp or email for sizing, orders, and returns.",
  path: "/contact",
});

export default async function ContactPage() {
  const settings = await getSettings();
  const brandName = resolveSiteName(settings);
  const whatsapp = resolveStoreWhatsApp(settings.whatsapp, settings.chrome?.footerWhatsapp);
  const hasWhatsApp = isWhatsAppConfigured(whatsapp);
  const phone = settings.supportPhone || settings.chrome?.footerPhone || "";
  const email = settings.supportEmail || settings.chrome?.footerEmail || "hello@garmentloop.com";
  const wa = hasWhatsApp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi ${brandName}, I have a question about an order / size.`)}`
    : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 pb-28 sm:py-16 md:pb-16">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Contact</p>
      <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
        {hasWhatsApp ? "We are on WhatsApp." : "Get in touch."}
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
        {hasWhatsApp
          ? "Most customers reach us there for size advice, order status, and returns. Email works too if you prefer a paper trail."
          : "Email us for size advice, order status, and returns. We reply within one business day."}
      </p>
      <div className="mt-8 space-y-3 text-sm">
        {wa && phone ? (
          <p className="break-words">
            WhatsApp ·{" "}
            <a className="underline underline-offset-4" href={wa}>
              {phone}
            </a>
          </p>
        ) : null}
        <p className="break-words">
          Email ·{" "}
          <a className="underline underline-offset-4" href={`mailto:${email}`}>
            {email}
          </a>
        </p>
        <p>Studio · Lahore, Pakistan</p>
        <p>Hours · Sunday–Thursday, 11:00–19:00 PKT</p>
      </div>
      {wa ? (
        <Button
          className="mt-8 h-11 w-full px-6 sm:w-auto"
          render={<a href={wa} target="_blank" rel="noreferrer" />}
        >
          Open WhatsApp
        </Button>
      ) : (
        <Button className="mt-8 h-11 w-full px-6 sm:w-auto" render={<a href={`mailto:${email}`} />}>
          Email us
        </Button>
      )}
    </div>
  );
}
