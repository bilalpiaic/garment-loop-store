import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product-card";
import { ShopFilters } from "@/components/shop-filters";
import { JsonLd } from "@/components/json-ld";
import { resolveSiteName } from "@/lib/brand";
import { filterProducts, getCollection, productsByCollection } from "@/lib/catalog";
import { getPublishedCatalog, getSettings } from "@/lib/platform";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([getPublishedCatalog(), getSettings()]);
  const collection = getCollection(slug, catalog.collections);
  if (!collection) return { title: "Collection" };
  return pageMeta({
    title: collection.name,
    description: collection.description,
    path: `/collection/${slug}`,
    images: collection.image ? [collection.image] : undefined,
    brandName: resolveSiteName(settings),
  });
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string; size?: string; maxPrice?: string; sort?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const catalog = await getPublishedCatalog();
  const collection = getCollection(slug, catalog.collections);
  if (!collection) notFound();
  const base = productsByCollection(slug, catalog.products);
  const products = filterProducts(
    {
      color: query.color,
      size: query.size,
      maxPrice: query.maxPrice ? Number(query.maxPrice) : undefined,
      sort: query.sort,
    },
    base,
  );

  return (
    <div className="page-shell-wide py-5 sm:py-8 lg:py-10">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Shop", path: "/shop" },
          { name: collection.name, path: `/collection/${slug}` },
        ])}
      />
      <p className="section-kicker">Collection</p>
      <h1 className="mt-1 font-serif text-2xl tracking-tight sm:text-3xl lg:text-4xl">
        {collection.name}
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground sm:mt-2">
        {collection.description}
      </p>
      <div className="mt-5 sm:mt-6">
        <Suspense>
          <ShopFilters
            basePath={`/collection/${slug}`}
            hideCategory
            resultCount={products.length}
            layout="stacked"
          />
        </Suspense>
        <ProductGrid
          products={products}
          listId={`collection-${slug}`}
          listName={collection.name}
          denser
        />
      </div>
    </div>
  );
}
