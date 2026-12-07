# GarmentLoop — Storefront Spec

## Routes

Home · Shop (multi-facet) · Collections/Categories · PDP · Cart · **multi-step Checkout** · Order confirm · Wishlist · Account (orders, addresses, returns) · Search · About · **Sustainability** · FAQ · Contact · **Policies** (privacy, terms, shipping) · Consent banner

## Checkout steps

1. Contact & address  
2. Shipping options + payment  
3. Review → Place order (guest OK)

## SEO / trust

- **Canonical host:** `https://garmentloop.com` via `site.url` / `NEXT_PUBLIC_SITE_URL` (`siteOrigin()` in `src/lib/seo.ts` — forces https for non-local hosts); root `metadataBase`, default OG + Twitter `summary_large_image`, `en_PK`.
- **HTTPS only:** `src/proxy.ts` 308-redirects `http` / `www` → `https://garmentloop.com`; HSTS via `next.config.ts` + proxy; Apache snippet in `deploy/htaccess-https.snippet` for edge redirects on cPanel.
- **Brand signals:** titles/descriptions/JSON-LD use Admin chrome site name; Organization/WebSite `alternateName` keeps GarmentLoop / GLOOP / gloop / loop discoverable.
- **Must:** per-route titles/descriptions (`pageMeta` / `brandedPageMeta`), Product JSON-LD (url/sku/AggregateOffer), dynamic `robots.ts` + `sitemap.ts` (no cart/checkout; includes policies + circular).
- **Should:** Organization + WebSite JSON-LD, BreadcrumbList (product/category/collection), FAQPage schema, Open Graph images (default `/og-default.svg`).
- **Search Console:** meta via `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`; file placeholder at `public/google-site-verification.html`.
- Private routes (cart, checkout, account, wishlist, order) set `robots: noindex` in addition to robots.txt disallow.
- Trust strip under hero (free delivery, COD, circular).
- **Note:** Technical SEO improves crawlability and brand matching; Google #1 ranking cannot be guaranteed.

## Persistence note

Works with demo seed when no DB — see architecture.md.
