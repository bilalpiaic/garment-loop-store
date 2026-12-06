import { Button } from "@/components/ui/button";
import { site } from "@/lib/site";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Contact",
  description: "Reach GarmentLoop on WhatsApp or email for sizing, orders, and returns.",
  path: "/contact",
});

export default function ContactPage() {
  const hasWhatsApp = Boolean(site.whatsapp && site.whatsapp !== "923001234567");
  const wa = hasWhatsApp
    ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hi GarmentLoop, I have a question about an order / size.")}`
    : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Contact</p>
      <h1 className="mt-2 font-serif text-4xl">
        {hasWhatsApp ? "We are on WhatsApp." : "Get in touch."}
      </h1>
      <p className="mt-4 text-muted-foreground">
        {hasWhatsApp
          ? "Most customers reach us there for size advice, order status, and returns. Email works too if you prefer a paper trail."
          : "Email us for size advice, order status, and returns. We reply within one business day."}
      </p>
      <div className="mt-8 space-y-3 text-sm">
        {wa && site.phone ? (
          <p>
            WhatsApp ·{" "}
            <a className="underline underline-offset-4" href={wa}>
              {site.phone}
            </a>
          </p>
        ) : null}
        <p>
          Email ·{" "}
          <a className="underline underline-offset-4" href={`mailto:${site.email}`}>
            {site.email}
          </a>
        </p>
        <p>Studio · {site.address}</p>
        <p>Hours · Sunday–Thursday, 11:00–19:00 PKT</p>
      </div>
      {wa ? (
        <Button className="mt-8 h-11 px-6" render={<a href={wa} target="_blank" rel="noreferrer" />}>
          Open WhatsApp
        </Button>
      ) : (
        <Button className="mt-8 h-11 px-6" render={<a href={`mailto:${site.email}`} />}>
          Email us
        </Button>
      )}
    </div>
  );
}
