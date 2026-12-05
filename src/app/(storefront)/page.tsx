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
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
      <div>
        <p className="section-kicker">{kicker}</p>
        <h2 className="mt-0.5 font-serif text-xl tracking-tight sm:text-2xl">{title}</h2>
      </div>
      <Link
        href={href}
        className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-olive sm:text-xs"
      >
        {linkLabel} <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const catalog = await getPublishedCatalog();
  const featured = featuredProducts(catalog.products);
  const newest = [...catalog.products].filter((product) => product.isNew).slice(0, 10);
  const essentials = productsByCollection("essentials", catalog.products).slice(0, 10);
  const saleWall = catalog.products
    .filter((product) => product.variants.some((v) => v.salePricePkr))
    .slice(0, 10);

  return (
    <div className="pb-16 md:pb-0">
      {/* Full-bleed lifestyle hero — Pakistani fashion ecommerce pattern */}
      <section className="relative isolate min-h-[100svh] overflow-hidden text-cream sm:min-h-[92vh]">
        <HeroParallax>
          <Image
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=2000&q=80"
            alt="Winter fashion lifestyle — coats and city light"
            fill
            priority
            className="animate-fade-in object-cover object-[center_20%]"
            sizes="100vw"
          />
        </HeroParallax>
        <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--ink)]/90 via-[color:var(--ink)]/25 to-[color:var(--olive-deep)]/35" />
        <div className="page-shell relative flex min-h-[100svh] flex-col justify-end pb-14 pt-24 sm:min-h-[92vh] sm:pb-20">
          <p className="animate-fade-up font-serif text-4xl tracking-[0.04em] text-cream sm:text-5xl md:text-6xl lg:text-7xl">
            GarmentLoop
          </p>
          <h1 className="animate-fade-up animation-delay-100 mt-3 max-w-xl text-balance text-lg font-medium leading-snug text-cream/95 sm:mt-4 sm:text-2xl md:text-3xl">
            Winter wardrobe, ready to shop.
          </h1>
          <p className="animate-fade-up animation-delay-200 mt-3 max-w-sm text-sm text-cream/75">
            Jackets, knits & layers — guest checkout and COD across Pakistan.
          </p>
          <div className="animate-fade-up animation-delay-300 mt-7 flex flex-wrap gap-2.5">
            <Button
              className="btn-lux btn-shimmer h-11 rounded-none bg-primary px-6 text-sm text-primary-foreground shadow-none hover:bg-[color:var(--olive-jewel)] sm:h-12 sm:rounded-sm"
              render={<Link href="/shop" />}
            >
              Shop now
            </Button>
            <Button
              variant="outline"
              className="btn-lux h-11 rounded-none border-cream/50 bg-transparent px-6 text-sm text-cream hover:bg-cream/10 hover:text-cream sm:h-12 sm:rounded-sm"
              render={<Link href="/collection/winter-collection" />}
            >
              Winter edit
            </Button>
          </div>
        </div>
      </section>

      {/* Utility strip */}
      <div className="border-b border-border/50 bg-[color:var(--ivory)]">
        <div className="page-shell flex gap-4 overflow-x-auto py-2.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:justify-center sm:gap-8 sm:text-[11px]">
          <span className="shrink-0 text-foreground">Free delivery over PKR {site.freeShippingThresholdPkr.toLocaleString("en-PK")}</span>
          <span className="shrink-0">COD in Pakistan</span>
          <span className="shrink-0">Easy returns</span>
        </div>
      </div>

      {/* Category model tiles */}
      <section className="border-b border-border/40 py-6 sm:py-8">
        <div className="page-shell mb-4 flex items-end justify-between">
          <div>
            <p className="section-kicker">Shop by category</p>
            <h2 className="mt-0.5 font-serif text-xl sm:text-2xl">Explore the floor</h2>
          </div>
          <Link
            href="/shop"
            className="text-[11px] font-medium uppercase tracking-[0.12em] text-olive sm:text-xs"
          >
            View all
          </Link>
        </div>
        <div className="page-shell">
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:gap-3 sm:px-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
            {catalog.categories.map((category) => (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                className="group relative w-[46vw] max-w-[220px] shrink-0 overflow-hidden sm:w-[30vw] lg:w-auto lg:max-w-none"
              >
                <div className="relative aspect-[3/4]">
                  <Image
                    src={category.image}
                    alt={category.name}
                    fill
                    className="object-cover transition duration-500 group-hover:scale-[1.05]"
                    sizes="(max-width: 1024px) 46vw, 25vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--ink)]/80 via-[color:var(--ink)]/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3">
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
              href="/shop"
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
                Circular wardrobe services: take-back, repair, and care.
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
