import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product-card";
import { JsonLd } from "@/components/json-ld";
import { resolveSiteName } from "@/lib/brand";
import { getCategory, productsByCategory } from "@/lib/catalog";
import { getPublishedCatalog, getSettings } from "@/lib/platform";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([getPublishedCatalog(), getSettings()]);
  const category = getCategory(slug, catalog.categories);
  if (!category) return { title: "Category" };
  return pageMeta({
    title: category.name,
    description: category.description,
    path: `/category/${slug}`,
    images: category.image ? [category.image] : undefined,
    brandName: resolveSiteName(settings),
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalog = await getPublishedCatalog();
  const category = getCategory(slug, catalog.categories);
  if (!category) notFound();
  const products = productsByCategory(slug, catalog.products);

  return (
    <div className="page-shell-wide py-5 sm:py-8 lg:py-10">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Shop", path: "/shop" },
          { name: category.name, path: `/category/${slug}` },
        ])}
      />
      <p className="section-kicker">Category</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-2 sm:gap-3">
        <h1 className="font-serif text-2xl tracking-tight sm:text-3xl lg:text-4xl">
          {category.name}
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {products.length} result{products.length === 1 ? "" : "s"}
        </p>
      </div>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground sm:mt-2">
        {category.description}
      </p>
      <div className="mt-6 sm:mt-8">
        <ProductGrid
          products={products}
          listId={`category-${slug}`}
          listName={category.name}
          denser
        />
      </div>
    </div>
  );
}
