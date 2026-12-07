import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ProductGallery } from "@/components/product-gallery";
import { ProductForm } from "@/components/product-form";
import { ProductGrid } from "@/components/product-card";
import { ProductReviews } from "@/components/product-reviews";
import { ProductQa } from "@/components/product-qa";
import { ViewItemTracker } from "@/components/analytics/view-item-tracker";
import { RecentlyViewedTracker } from "@/components/recently-viewed-tracker";
import { RecentlyViewedShelf } from "@/components/recently-viewed-shelf";
import { JsonLd } from "@/components/json-ld";
import { getProductBySlug, relatedProducts } from "@/lib/catalog";
import { resolveSiteName } from "@/lib/brand";
import {
  getPublishedCatalog,
  getSettings,
  listApprovedQuestions,
  listApprovedReviews,
} from "@/lib/platform";
import { site } from "@/lib/site";
import { absoluteUrl, breadcrumbJsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([getPublishedCatalog(), getSettings()]);
  const product = getProductBySlug(slug, catalog.products);
  if (!product) return { title: "Product" };
  return pageMeta({
    title: product.title,
    description: product.description,
    path: `/product/${product.slug}`,
    images: product.images[0] ? [product.images[0].src] : undefined,
    brandName: resolveSiteName(settings),
  });
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([getPublishedCatalog(), getSettings()]);
  const brandName = resolveSiteName(settings);
  const product = getProductBySlug(slug, catalog.products);
  if (!product) notFound();
  const related = relatedProducts(product, 8, catalog.products);
  const [reviews, questions] = await Promise.all([
    listApprovedReviews(product.id),
    listApprovedQuestions(product.id),
  ]);
  const avg =
    reviews.length === 0
      ? undefined
      : reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;

  const productUrl = absoluteUrl(`/product/${product.slug}`);
  const lowPrice = Math.min(...product.variants.map((v) => v.salePricePkr ?? v.pricePkr));
  const highPrice = Math.max(...product.variants.map((v) => v.pricePkr));
  const inStock = product.variants.some((v) => v.stock > 0);
  const firstSku = product.variants[0]?.sku;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.images.map((image) => image.src),
    url: productUrl,
    sku: firstSku,
    brand: { "@type": "Brand", name: brandName },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "PKR",
      lowPrice,
      highPrice,
      url: productUrl,
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      offerCount: product.variants.length,
    },
    ...(avg
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(avg.toFixed(1)),
            reviewCount: reviews.length,
          },
        }
      : {}),
  };

  const categoryLabel = product.category.replaceAll("-", " ");

  return (
    <div className="page-shell-wide pb-44 pt-3 sm:pt-6 lg:py-8 md:pb-10">
      <ViewItemTracker key={product.id} product={product} />
      <RecentlyViewedTracker key={`rv-${product.id}`} product={product} />
      <JsonLd
        data={[
          productJsonLd,
          breadcrumbJsonLd([
            { name: "Shop", path: "/shop" },
            { name: categoryLabel, path: `/category/${product.category}` },
            { name: product.title, path: `/product/${product.slug}` },
          ]),
        ]}
      />
      <nav className="mb-3 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[11px] uppercase tracking-[0.12em] text-foreground/70 sm:mb-4 sm:gap-x-2 sm:tracking-[0.14em]">
        <Link href="/shop" className="hover:text-olive">
          Shop
        </Link>
        <span className="normal-case tracking-normal">/</span>
        <Link href={`/category/${product.category}`} className="capitalize hover:text-olive">
          {product.category}
        </Link>
        <span className="normal-case tracking-normal">/</span>
        <span className="truncate normal-case tracking-normal text-foreground">{product.title}</span>
      </nav>

      <div className="grid items-start gap-5 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)] lg:gap-10 xl:gap-14">
        <ProductGallery images={product.images} title={product.title} />

        <div className="md:sticky md:top-28 md:self-start md:pb-8">
          {product.isNew ? (
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-olive">
              New arrival
            </p>
          ) : null}
          <h1 className="mt-1 font-serif text-[1.65rem] leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {product.title}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground sm:mt-2">{product.subtitle}</p>
          <div className="mt-5 border-t border-border/50 pt-5 sm:mt-6">
            <ProductForm product={product} />
          </div>
          <Accordion className="mt-6 border-t border-border/55 sm:mt-8" defaultValue={["description"]}>
            <AccordionItem value="description">
              <AccordionTrigger>Description</AccordionTrigger>
              <AccordionContent>
                <p>{product.description}</p>
                <ul className="mt-3 list-disc space-y-1 pl-4">
                  {product.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="specs">
              <AccordionTrigger>Specifications</AccordionTrigger>
              <AccordionContent>
                <dl className="space-y-2">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{spec.label}</dt>
                      <dd>{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="shipping">
              <AccordionTrigger>Shipping & returns</AccordionTrigger>
              <AccordionContent>
                <p>
                  Pakistan: standard or express zone rates (free standard over PKR{" "}
                  {site.freeShippingThresholdPkr.toLocaleString("en-PK")}). GCC and international air
                  options at checkout. Unused items can be returned within 30 days.
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      <ProductReviews
        productId={product.id}
        productSlug={product.slug}
        initialReviews={reviews}
        siteName={brandName}
      />
      <ProductQa
        productId={product.id}
        productSlug={product.slug}
        initialQuestions={questions}
        siteName={brandName}
      />

      {related.length > 0 ? (
        <section className="mt-10 border-t border-border/50 pt-8 sm:mt-14 sm:pt-12">
          <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
            <div>
              <p className="section-kicker">Related</p>
              <h2 className="mt-1 font-serif text-xl sm:text-2xl lg:text-3xl">You may also like</h2>
            </div>
            <Link
              href={`/category/${product.category}`}
              className="nav-link hidden text-sm text-olive sm:inline-flex"
            >
              Shop {categoryLabel}
            </Link>
          </div>
          <ProductGrid
            products={related}
            listId="related"
            listName="You may also like"
            denser
          />
        </section>
      ) : null}
      <RecentlyViewedShelf excludeProductId={product.id} className="mt-14 px-0 py-0" />
    </div>
  );
}
