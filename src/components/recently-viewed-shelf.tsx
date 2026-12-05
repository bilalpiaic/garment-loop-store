"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ProductGrid } from "@/components/product-card";
import { useCatalog } from "@/components/catalog-provider";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  boostByRecentlyViewed,
  readRecentlyViewed,
  recentlyViewedIds,
  type RecentlyViewedItem,
} from "@/lib/recently-viewed";
import type { Product } from "@/lib/catalog";
import { cn } from "@/lib/utils";

function useRecentlyViewed(): RecentlyViewedItem[] {
  const hydrated = useHydrated();
  const [items, setItems] = useState<RecentlyViewedItem[]>([]);

  const refresh = useCallback(() => {
    setItems(readRecentlyViewed());
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    refresh();
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === "garmentloop-recently-viewed") refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("garmentloop-recently-viewed", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("garmentloop-recently-viewed", refresh);
    };
  }, [hydrated, refresh]);

  return hydrated ? items : [];
}

export function RecentlyViewedShelf({
  excludeProductId,
  className,
}: {
  excludeProductId?: string;
  className?: string;
}) {
  const items = useRecentlyViewed();
  const { products } = useCatalog();

  const shelf = useMemo(() => {
    const ids = items.map((item) => item.id).filter((id) => id !== excludeProductId);
    if (ids.length === 0) return [] as Product[];
    const byId = new Map(products.map((product) => [product.id, product]));
    return ids.map((id) => byId.get(id)).filter((product): product is Product => Boolean(product));
  }, [items, products, excludeProductId]);

  if (shelf.length === 0) return null;

  return (
    <section className={cn("page-shell py-9 sm:py-12", className)}>
      <p className="section-kicker">Recently viewed</p>
      <h2 className="mt-1 font-serif text-xl tracking-tight sm:text-2xl">Continue shopping</h2>
      <div className="mt-5 sm:mt-6">
        <ProductGrid
          products={shelf}
          listId="recently-viewed"
          listName="Recently viewed"
          denser
        />
      </div>
    </section>
  );
}

/** Client shop grid with a soft sort boost for recently viewed ids. */
export function ShopPersonalizedGrid({
  products,
  listId = "shop",
  listName = "Shop",
  denser = true,
}: {
  products: Product[];
  listId?: string;
  listName?: string;
  denser?: boolean;
}) {
  const hydrated = useHydrated();
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    if (!hydrated) return;
    setRecentIds(recentlyViewedIds());
    function refresh() {
      setRecentIds(recentlyViewedIds());
    }
    window.addEventListener("garmentloop-recently-viewed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("garmentloop-recently-viewed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [hydrated]);

  const ordered = useMemo(
    () => (hydrated ? boostByRecentlyViewed(products, recentIds) : products),
    [products, recentIds, hydrated],
  );

  return (
    <ProductGrid products={ordered} listId={listId} listName={listName} denser={denser} />
  );
}
