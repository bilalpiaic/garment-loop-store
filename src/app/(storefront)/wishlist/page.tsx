"use client";

import { useMemo } from "react";
import { ProductGrid } from "@/components/product-card";
import { EmptyCommerce } from "@/components/empty-commerce";
import { useCatalog } from "@/components/catalog-provider";
import { useWishlistStore } from "@/store/store";
import { useHydrated } from "@/hooks/use-hydrated";

export default function WishlistPage() {
  const hydrated = useHydrated();
  const productIds = useWishlistStore((state) => state.productIds);
  const { products } = useCatalog();
  const saved = useMemo(
    () => products.filter((product) => productIds.includes(product.id)),
    [products, productIds],
  );

  return (
    <div className="page-shell-wide py-6 sm:py-8 lg:py-10">
      <p className="section-kicker">Saved</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-2 sm:gap-3">
        <h1 className="font-serif text-2xl tracking-tight sm:text-3xl">Wishlist</h1>
        {hydrated && saved.length > 0 ? (
          <p className="text-xs text-muted-foreground sm:text-sm">
            {saved.length} piece{saved.length === 1 ? "" : "s"}
          </p>
        ) : null}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Guest saves stay in this browser · sign in to sync.
      </p>
      <div className="mt-6 sm:mt-8">
        {!hydrated ? (
          <p className="text-sm text-muted-foreground">Loading saved pieces…</p>
        ) : saved.length === 0 ? (
          <EmptyCommerce
            title="Nothing saved yet"
            description="Tap the heart on a product card to keep it for later."
            ctaHref="/shop"
            ctaLabel="Browse shop"
            secondaryHref="/collection/winter-collection"
            secondaryLabel="Winter collection"
          />
        ) : (
          <ProductGrid products={saved} listId="wishlist" listName="Wishlist" denser />
        )}
      </div>
    </div>
  );
}
