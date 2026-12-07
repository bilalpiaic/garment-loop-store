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
  const linkClass =
    "inline-flex min-h-10 items-center py-1 text-ink hover:text-olive sm:min-h-0 sm:py-0.5";

  return (
    <footer className="ink-band mt-auto border-t border-champagne/35 pb-[4.5rem] md:pb-0">
      <div className="gold-rule opacity-80" />
      <div className="page-shell grid grid-cols-2 gap-x-5 gap-y-8 py-10 sm:gap-x-8 sm:gap-y-10 sm:py-12 md:grid-cols-4 md:gap-x-10 lg:py-14">
        <div className="col-span-2 space-y-3.5 md:col-span-1">
          <p className="font-serif text-[1.75rem] leading-none tracking-tight text-ink sm:text-2xl">
            {siteName}
          </p>
          <p className="max-w-md text-base leading-relaxed text-ink/80 sm:text-[15px]">
            {config.footerBlurb}
          </p>
        </div>
        {config.footerShowCategories ? (
          <div className="min-w-0">
            <p className="section-kicker mb-3.5">Shop</p>
            <ul className="space-y-1 text-base sm:space-y-2 sm:text-[15px]">
              <li>
                <Link href="/shop" className={linkClass}>
                  All products
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link href={`/category/${category.slug}`} className={linkClass}>
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {config.footerColumns.map((column) => (
          <div key={column.title} className="min-w-0">
            <p className="section-kicker mb-3.5">{column.title}</p>
            <ul className="space-y-1 text-base sm:space-y-2 sm:text-[15px]">
              {column.links.map((link) => (
                <li key={`${column.title}-${link.href}-${link.label}`}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="min-w-0">
          <p className="section-kicker mb-3.5">Contact</p>
          <ul className="space-y-1 text-base text-ink/85 sm:space-y-2 sm:text-[15px]">
            {isWhatsAppConfigured(whatsapp) ? (
              <li className="flex min-h-10 flex-wrap items-center gap-x-1.5 py-1 sm:min-h-0 sm:py-0.5">
                <span className="text-ink/70">WhatsApp</span>
                <a
                  className="text-ink hover:text-olive"
                  href={`https://wa.me/${normalizeWhatsAppDigits(whatsapp)}`}
                >
                  {phone || whatsapp}
                </a>
              </li>
            ) : (
              <li>
                <Link className={linkClass} href="/contact">
                  Contact & WhatsApp
                </Link>
              </li>
            )}
            {email ? (
              <li>
                <a className={`${linkClass} break-words text-[15px] sm:text-[15px]`} href={`mailto:${email}`}>
                  {email}
                </a>
              </li>
            ) : null}
            {phone && !isWhatsAppConfigured(whatsapp) ? (
              <li className="flex min-h-10 items-center py-1 text-ink sm:min-h-0 sm:py-0.5">
                {phone}
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-champagne/35">
        <p className="page-shell py-4 text-sm leading-relaxed text-ink/75">
          © {new Date().getFullYear()} {siteName}
          {config.footerBottomNote ? `. ${config.footerBottomNote}` : ""}
        </p>
      </div>
    </footer>
  );
}
