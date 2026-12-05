import { Suspense } from "react";
import { ShopPersonalizedGrid, RecentlyViewedShelf } from "@/components/recently-viewed-shelf";
import { ShopFilters } from "@/components/shop-filters";
import { filterProducts } from "@/lib/catalog";
import { getPublishedCatalog } from "@/lib/platform";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Shop",
  description: "Browse GarmentLoop jackets, knitwear, trousers, and winter accessories.",
  path: "/shop",
});

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    color?: string;
    size?: string;
    maxPrice?: string;
    q?: string;
    sort?: string;
  }>;
}) {
  const params = await searchParams;
  const catalog = await getPublishedCatalog();
  const products = filterProducts(
    {
      category: params.category,
      color: params.color,
      size: params.size,
      maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
      q: params.q,
      sort: params.sort,
    },
    catalog.products,
  );

  return (
    <div className="page-shell-wide py-5 sm:py-8 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/50 pb-4">
        <div>
          <p className="section-kicker">Shop</p>
          <h1 className="mt-1 font-serif text-2xl tracking-tight sm:text-3xl lg:text-4xl">
            All products
          </h1>
        </div>
        <p className="hidden text-sm text-muted-foreground sm:block">
          {products.length} piece{products.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="mt-4 grid gap-6 sm:mt-6 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[14rem_minmax(0,1fr)]">
        <Suspense>
          <ShopFilters resultCount={products.length} layout="rail" />
        </Suspense>
        <div className="min-w-0">
          <ShopPersonalizedGrid products={products} listId="shop" listName="Shop" denser />
        </div>
      </div>

      <RecentlyViewedShelf className="mt-12 px-0 py-0 sm:mt-16" />
    </div>
  );
}
