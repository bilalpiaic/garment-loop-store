import Link from "next/link";
import type { Category } from "@/lib/catalog";
import { DEFAULT_CHROME, type StorefrontChrome } from "@/lib/identity";
import { isWhatsAppConfigured, normalizeWhatsAppDigits } from "@/lib/whatsapp";

export function SiteFooter({
  categories,
  chrome,
}: {
  categories: Category[];
  chrome?: StorefrontChrome;
}) {
  const config = chrome ?? DEFAULT_CHROME;
  const siteName = config.siteName || "GarmentLoop";
  const email = config.footerEmail;
  const whatsapp = config.footerWhatsapp;
  const phone = config.footerPhone;

  return (
    <footer className="ink-band mt-auto pb-[4.5rem] md:pb-0">
      <div className="gold-rule opacity-70" />
      <div className="page-shell grid gap-8 py-10 sm:grid-cols-2 sm:gap-10 sm:py-12 md:grid-cols-4 lg:py-14">
        <div className="space-y-3 sm:col-span-2 md:col-span-1">
          <p className="font-serif text-2xl tracking-tight text-ink">{siteName}</p>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            {config.footerBlurb}
          </p>
        </div>
        {config.footerShowCategories ? (
          <div>
            <p className="section-kicker mb-3">Shop</p>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/shop" className="hover:text-olive">
                  All products
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link href={`/category/${category.slug}`} className="hover:text-olive">
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {config.footerColumns.map((column) => (
          <div key={column.title}>
            <p className="section-kicker mb-3">{column.title}</p>
            <ul className="space-y-2 text-sm">
              {column.links.map((link) => (
                <li key={`${column.title}-${link.href}-${link.label}`}>
                  <Link href={link.href} className="hover:text-olive">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="section-kicker mb-3">Contact</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {isWhatsAppConfigured(whatsapp) ? (
              <li>
                WhatsApp{" "}
                <a
                  className="text-foreground hover:text-olive"
                  href={`https://wa.me/${normalizeWhatsAppDigits(whatsapp)}`}
                >
                  {phone || whatsapp}
                </a>
              </li>
            ) : (
              <li>
                <Link className="text-foreground hover:text-olive" href="/contact">
                  Contact & WhatsApp
                </Link>
              </li>
            )}
            {email ? (
              <li>
                <a className="text-foreground hover:text-olive" href={`mailto:${email}`}>
                  {email}
                </a>
              </li>
            ) : null}
            {phone && !isWhatsAppConfigured(whatsapp) ? (
              <li className="text-foreground">{phone}</li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-champagne/20">
        <p className="page-shell py-4 text-xs text-muted-foreground">
          © {new Date().getFullYear()} {siteName}
          {config.footerBottomNote ? `. ${config.footerBottomNote}` : ""}
        </p>
      </div>
    </footer>
  );
}
