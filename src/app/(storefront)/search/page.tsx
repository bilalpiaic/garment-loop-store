import Link from "next/link";
import { ProductGrid } from "@/components/product-card";
import { EmptyCommerce } from "@/components/empty-commerce";
import { searchProducts } from "@/lib/catalog";
import { getPublishedCatalog } from "@/lib/platform";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
  title: "Search",
  description: "Search GarmentLoop jackets, knits, and circular wardrobe essentials.",
  path: "/search",
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const catalog = await getPublishedCatalog();
  const results = searchProducts(q, catalog.products);

  return (
    <div className="page-shell-wide py-6 sm:py-8 lg:py-10">
      <p className="section-kicker">Search</p>
      <h1 className="mt-1 font-serif text-2xl tracking-tight sm:text-3xl">
        {q ? `Results for “${q}”` : "Search the store"}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {q
          ? `${results.length} ${results.length === 1 ? "piece" : "pieces"} found`
          : "Use the search icon in the header to find jackets, knits, and more."}
      </p>
      {!q ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {catalog.categories.slice(0, 6).map((category) => (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className="border border-border/70 px-2.5 py-1 text-[11px] tracking-wide hover:border-foreground/50"
            >
              {category.name}
            </Link>
          ))}
        </div>
      ) : null}
      <div className="mt-6 sm:mt-8">
        {q ? (
          results.length === 0 ? (
            <EmptyCommerce
              title="No pieces matched"
              description="Try another keyword, or browse the full floor."
              ctaHref="/shop"
              ctaLabel="Shop all"
              secondaryHref="/collection/winter-collection"
              secondaryLabel="Winter collection"
            />
          ) : (
            <ProductGrid
              products={results}
              listId="search"
              listName={`Search: ${q}`}
              denser
            />
          )
        ) : null}
      </div>
    </div>
  );
}