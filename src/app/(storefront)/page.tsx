import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/product-card";
import { RecentlyViewedShelf } from "@/components/recently-viewed-shelf";
import { HeroParallax } from "@/components/hero-parallax";
import { Reveal } from "@/components/reveal";
import { StoreImage } from "@/components/store-image";
import { featuredProducts, productsByCollection } from "@/lib/catalog";
import {
  brandAlsoKnownAs,
  brandDescription,
  brandDocumentTitle,
  brandTagline,
  resolveSiteName,
} from "@/lib/brand";
import { getPublishedCatalog, getSettings } from "@/lib/platform";
import { site } from "@/lib/site";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata() {
  const settings = await getSettings();
  const brandName = resolveSiteName(settings);
  return pageMeta({
    title: brandDocumentTitle(brandName, brandTagline(settings)),
    description: brandDescription(brandName),
    path: "/",
    absoluteTitle: true,
    brandName,
    images: [
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=2000&q=80",
    ],
  });
}

function MerchRailHeader({
  kicker,
  title,
  href,
  linkLabel,
}: {
  kicker: string;
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
      <div className="min-w-0">
        <p className="section-kicker">{kicker}</p>
        <h2 className="mt-0.5 font-serif text-xl tracking-tight sm:text-2xl">{title}</h2>
      </div>
      <Link
        href={href}
        className="inline-flex shrink-0 items-center gap-1 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-olive sm:text-xs"
      >
        {linkLabel} <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const [catalog, settings] = await Promise.all([getPublishedCatalog(), getSettings()]);
  const brandName = resolveSiteName(settings);
  const aka = brandAlsoKnownAs(brandName);
  const featured = featuredProducts(catalog.products);
  const newest = [...catalog.products].filter((product) => product.isNew).slice(0, 10);
  const essentials = productsByCollection("essentials", catalog.products).slice(0, 10);
  const saleWall = catalog.products
    .filter((product) => product.variants.some((v) => v.salePricePkr))
    .slice(0, 10);

  return (
    <div className="pb-[4.5rem] md:pb-0">
      {/* Full-bleed lifestyle hero — Pakistani fashion ecommerce pattern */}
      <section className="relative isolate min-h-[min(100svh,52rem)] overflow-x-clip overflow-y-hidden text-cream md:min-h-[min(88vh,46rem)] lg:min-h-[min(92vh,52rem)]">
        <HeroParallax>
          <Image
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=2000&q=80"
            alt="Winter fashion lifestyle — coats and city light"
            fill
            priority
            className="animate-fade-in object-cover object-[center_20%] md:object-[center_28%]"
            sizes="100vw"
          />
        </HeroParallax>
        {/* Brand ink/olive scrim — desktop only; mobile shows the photo clean */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-[color:var(--ink)]/90 via-[color:var(--ink)]/25 to-[color:var(--olive-deep)]/35 md:block"
        />
        <div className="page-shell relative flex min-h-[min(100svh,52rem)] flex-col justify-end pb-20 pt-24 md:min-h-[min(88vh,46rem)] md:pb-20 lg:min-h-[min(92vh,52rem)] lg:pb-24">
          <p className="hero-copy animate-fade-up font-serif text-[clamp(2.15rem,8vw,4.5rem)] leading-none tracking-[0.04em] text-cream">
            {brandName}
          </p>
          <h1 className="hero-copy animate-fade-up animation-delay-100 mt-3 max-w-xl text-balance text-[clamp(1.05rem,3.6vw,1.875rem)] font-medium leading-snug text-cream sm:mt-4 md:text-cream/95">
            Winter wardrobe, ready to shop.
          </h1>
          <p className="hero-copy-muted animate-fade-up animation-delay-200 mt-3 max-w-sm text-sm leading-relaxed text-cream md:max-w-md md:text-[15px] md:text-cream/80">
            {aka
              ? `${aka}. Jackets, knits & layers — guest checkout and COD across Pakistan.`
              : "Jackets, knits & layers — guest checkout and COD across Pakistan."}
          </p>
          <div className="animate-fade-up animation-delay-300 mt-7 flex w-full flex-col gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap">
            <Button
              className="btn-lux btn-shimmer h-12 w-full rounded-none bg-primary px-6 text-sm text-primary-foreground shadow-none hover:bg-[color:var(--olive-jewel)] sm:h-12 sm:w-auto sm:rounded-sm"
              render={<Link href="/shop" />}
            >
              Shop now
            </Button>
            <Button
              variant="outline"
              className="btn-lux h-12 w-full rounded-none border-cream bg-cream px-6 text-sm text-ink shadow-none hover:bg-[color:var(--champagne-soft)] hover:text-ink dark:border-cream dark:bg-cream dark:text-ink dark:hover:bg-[color:var(--champagne-soft)] dark:hover:text-ink sm:h-12 sm:w-auto sm:rounded-sm md:border-cream/50 md:bg-transparent md:text-cream md:hover:bg-cream/10 md:hover:text-cream md:dark:border-cream/50 md:dark:bg-transparent md:dark:text-cream md:dark:hover:bg-cream/10 md:dark:hover:text-cream"
              render={<Link href="/collection/winter-collection" />}
            >
              Winter edit
            </Button>
          </div>
        </div>
      </section>

      {/* Utility strip */}
      <div className="border-b border-border/50 bg-card">
        <div className="page-shell rail-scroll flex gap-5 overflow-x-auto py-3 text-[11px] uppercase tracking-[0.12em] text-foreground/85 sm:justify-center sm:gap-8 sm:overflow-visible sm:text-[11px] sm:tracking-[0.14em] sm:text-foreground/70">
          <span className="shrink-0 font-medium text-foreground">Free delivery over PKR {site.freeShippingThresholdPkr.toLocaleString("en-PK")}</span>
          <span className="shrink-0">COD in Pakistan</span>
          <span className="shrink-0">Easy returns</span>
        </div>
      </div>

      {/* Category model tiles */}
      <section className="border-b border-border/40 py-6 sm:py-8 md:py-10">
        <div className="page-shell mb-4 flex items-end justify-between gap-3 sm:mb-5">
          <div>
            <p className="section-kicker">Shop by category</p>
            <h2 className="mt-0.5 font-serif text-xl sm:text-2xl">Explore the floor</h2>
          </div>
          <Link
            href="/shop"
            className="shrink-0 text-[11px] font-medium uppercase tracking-[0.12em] text-olive sm:text-xs"
          >
            View all
          </Link>
        </div>
        <div className="page-shell">
          <div className="rail-scroll -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:gap-3 sm:px-5 md:mx-0 md:grid md:grid-cols-4 md:gap-3 md:overflow-visible md:px-0 md:snap-none">
            {catalog.categories.map((category) => (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                className="group relative w-[58vw] max-w-[240px] shrink-0 snap-start overflow-hidden sm:w-[38vw] md:w-auto md:max-w-none"
              >
                <div className="relative aspect-[3/4]">
                  <StoreImage
                    src={category.image}
                    alt={category.name}
                    fill
                    className="object-cover transition duration-500 group-hover:scale-[1.05]"
                    sizes="(max-width: 768px) 58vw, 25vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--ink)]/80 via-[color:var(--ink)]/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5">
                    <h3 className="text-sm font-medium tracking-wide text-cream sm:text-base">
                      {category.name}
                    </h3>
                    <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-cream/70">
                      Shop now
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {saleWall.length > 0 ? (
        <section className="page-shell-wide py-7 sm:py-9">
          <Reveal>
            <MerchRailHeader
              kicker="Offers"
              title="Sale wall"
              href="/shop?sale=1"
              linkLabel="Shop sale"
            />
          </Reveal>
          <Reveal delayMs={60}>
            <ProductGrid products={saleWall} listId="home-sale" listName="Sale" denser />
          </Reveal>
        </section>
      ) : null}

      <section className="page-shell-wide py-7 sm:py-9">
        <Reveal>
          <MerchRailHeader
            kicker="Featured"
            title="Bestsellers"
            href="/shop"
            linkLabel="Shop all"
          />
        </Reveal>
        <Reveal delayMs={60}>
          <ProductGrid
            products={featured}
            listId="home-featured"
            listName="Featured"
            denser
          />
        </Reveal>
      </section>

      {newest.length > 0 ? (
        <section className="page-shell-wide pb-7 sm:pb-9">
          <Reveal>
            <MerchRailHeader
              kicker="New in"
              title="Fresh arrivals"
              href="/shop?sort=newest"
              linkLabel="Shop new"
            />
          </Reveal>
          <Reveal delayMs={60}>
            <ProductGrid products={newest} listId="home-new" listName="New" denser />
          </Reveal>
        </section>
      ) : null}

      <section className="page-shell-wide pb-7 sm:pb-9">
        <Reveal>
          <MerchRailHeader
            kicker="Essentials"
            title="Everyday layers"
            href="/collection/essentials"
            linkLabel="Shop essentials"
          />
        </Reveal>
        <Reveal delayMs={60}>
          <ProductGrid
            products={essentials}
            listId="home-essentials"
            listName="Essentials"
            denser
          />
        </Reveal>
      </section>

      <Reveal>
        <section className="border-t border-border/50 bg-[color:var(--olive-deep)] text-cream">
          <div className="page-shell flex flex-col items-start justify-between gap-4 py-10 sm:flex-row sm:items-center sm:py-12">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-cream/65">Atelier</p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl">Made to last — then return.</h2>
              <p className="mt-2 max-w-md text-sm text-cream/70">
                {brandName === "GarmentLoop"
                  ? "Circular wardrobe services from GarmentLoop (GLOOP): take-back, repair, and care."
                  : `Circular wardrobe services from ${brandName} / GarmentLoop: take-back, repair, and care.`}
              </p>
            </div>
            <Button
              variant="outline"
              className="btn-lux h-10 rounded-none border-cream/40 bg-transparent px-5 text-sm text-cream hover:bg-cream/10 hover:text-cream sm:rounded-sm"
              render={<Link href="/circular" />}
            >
              Circular programs
            </Button>
          </div>
        </section>
      </Reveal>

      <RecentlyViewedShelf />
    </div>
  );
}
