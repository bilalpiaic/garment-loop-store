import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/product-card";
import { RecentlyViewedShelf } from "@/components/recently-viewed-shelf";
import { HeroParallax } from "@/components/hero-parallax";
import { Reveal } from "@/components/reveal";
import { featuredProducts, productsByCollection } from "@/lib/catalog";
import { getPublishedCatalog } from "@/lib/platform";
import { site } from "@/lib/site";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: `${site.name} — Circular wardrobe atelier`,
  description: site.description,
  path: "/",
  absoluteTitle: true,
  images: [
    "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=2000&q=80",
  ],
});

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
    <div className="mb-5 flex items-end justify-between gap-3 sm:mb-6">
      <div>
        <p className="section-kicker">{kicker}</p>
        <h2 className="mt-1 font-serif text-xl tracking-tight sm:text-2xl">{title}</h2>
      </div>
      <Link
        href={href}
        className="nav-link hidden items-center gap-1 text-xs text-olive sm:inline-flex sm:text-sm"
      >
        {linkLabel} <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const catalog = await getPublishedCatalog();
  const featured = featuredProducts(catalog.products);
  const newest = [...catalog.products]
    .filter((product) => product.isNew)
    .slice(0, 8);
  const essentials = productsByCollection("essentials", catalog.products).slice(0, 8);

  return (
    <div>
      <section className="relative isolate min-h-[90vh] overflow-hidden text-cream">
        <HeroParallax>
          <Image
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=2000&q=80"
            alt="Winter fashion editorial — wool coats and city light"
            fill
            priority
            className="animate-fade-in object-cover"
            sizes="100vw"
          />
        </HeroParallax>
        <div className="absolute inset-0 bg-[linear-gradient(118deg,rgba(14,22,18,0.88)_0%,rgba(31,51,40,0.55)_52%,rgba(14,22,18,0.35)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--ink)]/94 via-transparent to-[color:var(--ink)]/28" />
        <div className="page-shell relative flex min-h-[90vh] flex-col justify-end pb-16 pt-28 sm:pb-24">
          <div className="gold-rule mb-7 max-w-xs opacity-75" />
          <p className="animate-fade-up font-serif text-5xl tracking-[0.06em] text-cream sm:text-6xl md:text-7xl">
            GarmentLoop
          </p>
          <h1 className="animate-fade-up animation-delay-100 mt-5 max-w-2xl text-balance font-serif text-3xl leading-[1.08] text-cream/95 sm:text-5xl md:text-6xl">
            Warmth, cut with intention.
          </h1>
          <p className="animate-fade-up animation-delay-200 mt-5 max-w-md text-sm leading-relaxed text-cream/80 sm:text-base">
            {site.tagline} Winter layers built to outlast a single season — then return to the loop.
          </p>
          <div className="animate-fade-up animation-delay-300 mt-9 flex flex-wrap gap-3">
            <Button
              className="btn-lux btn-shimmer h-12 bg-primary px-7 text-primary-foreground shadow-none hover:bg-[color:var(--olive-jewel)]"
              render={<Link href="/collection/winter-collection" />}
            >
              Shop winter collection
            </Button>
            <Button
              variant="outline"
              className="btn-lux h-12 border-champagne/45 bg-transparent px-7 text-cream hover:bg-cream/10 hover:text-cream"
              render={<Link href="/shop" />}
            >
              Browse all
            </Button>
          </div>
        </div>
      </section>

      <Reveal>
        <section className="border-b border-border/50">
          <div className="page-shell flex flex-col gap-3 py-4 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-3.5 sm:text-xs">
            <p>
              <span className="font-medium text-foreground">Free standard delivery</span>
              <span className="mx-2 text-champagne/70">·</span>
              Over PKR {site.freeShippingThresholdPkr.toLocaleString("en-PK")} in Pakistan
            </p>
            <p className="hidden sm:block">
              <span className="font-medium text-foreground">Guest checkout + COD</span>
              <span className="mx-2 text-champagne/70">·</span>
              No account required
            </p>
            <p>
              <Link href="/circular" className="font-medium text-olive underline-offset-4 hover:underline">
                Circular services
              </Link>
              <span className="mx-2 text-champagne/70">·</span>
              Take-back & repair
            </p>
          </div>
        </section>
      </Reveal>

      <section className="border-b border-border/40 py-8 sm:py-10">
        <Reveal className="page-shell">
          <MerchRailHeader
            kicker="Shop by category"
            title="Find your layer"
            href="/shop"
            linkLabel="Shop all"
          />
        </Reveal>
        <Reveal delayMs={60}>
          <div className="page-shell">
            <div className="-mx-3 flex gap-2.5 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:gap-3 sm:px-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-3 lg:overflow-visible lg:px-0 lg:pb-0">
              {catalog.categories.map((category) => (
                <Link
                  key={category.slug}
                  href={`/category/${category.slug}`}
                  className="group relative w-[40vw] max-w-[200px] shrink-0 overflow-hidden border border-transparent transition hover:border-champagne/35 sm:w-[26vw] lg:w-auto lg:max-w-none"
                >
                  <div className="relative aspect-[3/4]">
                    <Image
                      src={category.image}
                      alt={category.name}
                      fill
                      className="object-cover transition duration-500 ease-out group-hover:scale-[1.04]"
                      sizes="(max-width: 1024px) 40vw, 25vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--ink)]/78 via-transparent to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-2.5 text-cream sm:p-3">
                      <h3 className="text-[13px] font-medium tracking-wide sm:text-sm">
                        {category.name}
                      </h3>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      <section className="page-shell py-9 sm:py-12">
        <Reveal>
          <MerchRailHeader
            kicker="Featured"
            title="Pieces that earn their keep"
            href="/shop"
            linkLabel="Shop all"
          />
        </Reveal>
        <Reveal delayMs={80}>
          <ProductGrid
            products={featured}
            listId="home-featured"
            listName="Featured"
            denser
          />
        </Reveal>
      </section>

      {newest.length > 0 ? (
        <section className="page-shell pb-9 sm:pb-12">
          <Reveal>
            <MerchRailHeader
              kicker="New"
              title="Just in"
              href="/shop?sort=newest"
              linkLabel="Shop new"
            />
          </Reveal>
          <Reveal delayMs={80}>
            <ProductGrid products={newest} listId="home-new" listName="New" denser />
          </Reveal>
        </section>
      ) : null}

      <section className="page-shell pb-9 sm:pb-12">
        <Reveal>
          <MerchRailHeader
            kicker="Essentials"
            title="Reach for these all season"
            href="/collection/essentials"
            linkLabel="Shop essentials"
          />
        </Reveal>
        <Reveal delayMs={80}>
          <ProductGrid
            products={essentials}
            listId="home-essentials"
            listName="Essentials"
            denser
          />
        </Reveal>
      </section>

      <Reveal>
        <section className="border-t border-border/50">
          <div className="page-shell grid items-center gap-8 py-12 lg:grid-cols-2 lg:gap-12 lg:py-14">
            <div className="relative aspect-[4/5] overflow-hidden sm:aspect-[5/4] lg:aspect-[4/5]">
              <Image
                src="https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=1400&q=80"
                alt="GarmentLoop atelier"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
            <div>
              <p className="section-kicker">Atelier</p>
              <h2 className="mt-1.5 font-serif text-2xl text-balance sm:text-3xl">
                Made to last — then return.
              </h2>
              <p className="mt-3 max-w-md text-sm text-muted-foreground">
                Outerwear and knits for longevity: dense wool, honest fill, fits that travel.
              </p>
              <Button
                variant="outline"
                className="btn-lux mt-5 h-10 rounded-sm border-olive/40 px-5 text-sm text-olive hover:bg-olive hover:text-cream"
                render={<Link href="/about" />}
              >
                Our story
              </Button>
            </div>
          </div>
        </section>
      </Reveal>

      <RecentlyViewedShelf />
    </div>
  );
}
