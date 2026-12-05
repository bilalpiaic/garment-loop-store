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
    <div className="page-shell py-8 sm:py-10">
      <div className="mb-2 flex items-baseline gap-3">
        <p className="section-kicker">Shop</p>
      </div>
      <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">All products</h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-10">
        <Suspense>
          <ShopFilters resultCount={products.length} layout="rail" />
        </Suspense>
        <div className="min-w-0">
          <ShopPersonalizedGrid products={products} listId="shop" listName="Shop" />
        </div>
      </div>

      <RecentlyViewedShelf className="mt-16 px-0 py-0" />
    </div>
  );
}
