import { Suspense } from "react";
import { ShopPersonalizedGrid, RecentlyViewedShelf } from "@/components/recently-viewed-shelf";
import { ShopFilters } from "@/components/shop-filters";
import { filterProducts } from "@/lib/catalog";
import { getPublishedCatalog } from "@/lib/platform";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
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
    sale?: string;
  }>;
}) {
  const params = await searchParams;
  const catalog = await getPublishedCatalog();
  const saleOnly = params.sale === "1" || params.sale === "true";
  const products = filterProducts(
    {
      category: params.category,
      color: params.color,
      size: params.size,
      maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
      q: params.q,
      sort: params.sort,
      sale: saleOnly,
    },
    catalog.products,
  );
  const heading = saleOnly
    ? "Sale"
    : params.category
      ? catalog.categories.find((item) => item.slug === params.category)?.name ?? "Shop"
      : params.q
        ? `Results for “${params.q}”`
        : "All products";

  return (
    <div className="page-shell-wide pb-28 pt-4 sm:py-6 lg:py-8 md:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border/50 pb-3 sm:pb-4">
        <div className="min-w-0">
          <p className="section-kicker">Shop</p>
          <h1 className="mt-0.5 truncate font-serif text-2xl tracking-tight sm:text-3xl">
            {heading}
          </h1>
        </div>
        <p className="shrink-0 text-xs tabular-nums text-muted-foreground sm:text-sm">
          {products.length} piece{products.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="mt-3 grid gap-4 sm:mt-5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[13.5rem_minmax(0,1fr)]">
        <Suspense>
          <ShopFilters resultCount={products.length} layout="rail" />
        </Suspense>
        <div className="min-w-0">
          <ShopPersonalizedGrid products={products} listId="shop" listName="Shop" denser />
        </div>
      </div>

      <RecentlyViewedShelf className="mt-10 px-0 py-0 sm:mt-14" />
    </div>
  );
}
