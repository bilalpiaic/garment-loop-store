import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product-card";
import { JsonLd } from "@/components/json-ld";
import { getCategory, productsByCategory } from "@/lib/catalog";
import { getPublishedCatalog } from "@/lib/platform";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await getPublishedCatalog();
  const category = getCategory(slug, catalog.categories);
  if (!category) return { title: "Category" };
  return pageMeta({
    title: category.name,
    description: category.description,
    path: `/category/${slug}`,
    images: category.image ? [category.image] : undefined,
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalog = await getPublishedCatalog();
  const category = getCategory(slug, catalog.categories);
  if (!category) notFound();
  const products = productsByCategory(slug, catalog.products);

  return (
    <div className="page-shell py-8 sm:py-10">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Shop", path: "/shop" },
          { name: category.name, path: `/category/${slug}` },
        ])}
      />
      <p className="section-kicker">Category</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-3">
        <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{category.name}</h1>
        <p className="text-sm text-muted-foreground">
          {products.length} result{products.length === 1 ? "" : "s"}
        </p>
      </div>
      <p className="mt-2 max-w-xl text-sm text-muted-foreground">{category.description}</p>
      <div className="mt-8">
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
