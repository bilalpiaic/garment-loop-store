"use client";

import Image from "next/image";
import Link from "next/link";
import { comparePrice, lowestPrice, uniqueColors, type Product } from "@/lib/catalog";
import { Price } from "@/components/price";
import { ProductQuickView } from "@/components/product-quick-view";
import { WishlistButton } from "@/components/wishlist-button";
import { EmptyCommerce } from "@/components/empty-commerce";
import { ViewItemListTracker } from "@/components/analytics/view-item-list-tracker";
import { productToItem, trackSelectItem } from "@/lib/analytics";
import { cn } from "@/lib/utils";

export function ProductCard({
  product,
  listId,
  listName,
}: {
  product: Product;
  listId?: string;
  listName?: string;
}) {
  const price = lowestPrice(product);
  const compare = comparePrice(product);
  const colors = uniqueColors(product);
  const primary = product.images[0];
  const secondary = product.images[1];

  function onSelect() {
    trackSelectItem(productToItem(product), listId, listName);
  }

  return (
    <div className="group block">
      <div className="relative aspect-[3/4] overflow-hidden rounded-none bg-secondary/50">
        <Link href={`/product/${product.slug}`} className="absolute inset-0" onClick={onSelect}>
          {primary ? (
            <Image
              src={primary.src}
              alt={primary.alt ?? product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 20vw"
              className={cn(
                "object-cover transition duration-500 ease-out",
                secondary
                  ? "opacity-100 group-hover:opacity-0 group-active:opacity-0"
                  : "group-hover:scale-[1.03]",
              )}
            />
          ) : null}
          {secondary ? (
            <Image
              src={secondary.src}
              alt={secondary.alt ?? product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 20vw"
              className="object-cover opacity-0 transition duration-500 ease-out group-hover:opacity-100 group-active:opacity-100"
            />
          ) : null}
        </Link>

        <div className="absolute top-1.5 left-1.5 z-10 flex flex-col gap-1 sm:top-2 sm:left-2">
          {product.isNew ? (
            <span className="bg-cream/95 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-charcoal">
              New
            </span>
          ) : null}
          {compare ? (
            <span className="bg-copper px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-cream">
              Sale
            </span>
          ) : null}
        </div>

        <div className="absolute top-1.5 right-1.5 z-10 sm:top-2 sm:right-2">
          <WishlistButton
            productId={product.id}
            variant="ghost"
            className="size-8 rounded-none border border-border/40 bg-cream/90 text-ink shadow-none hover:bg-cream hover:text-olive sm:size-9"
          />
        </div>

        <div className="absolute inset-x-0 bottom-0 z-10">
          <div className="sm:hidden">
            <ProductQuickView product={product} mobileStrip />
          </div>
          <div className="hidden sm:block">
            <ProductQuickView product={product} />
          </div>
        </div>
      </div>

      <Link
        href={`/product/${product.slug}`}
        className="mt-1.5 block space-y-0.5 sm:mt-2"
        onClick={onSelect}
      >
        <h3 className="line-clamp-2 text-[12px] font-medium leading-snug tracking-tight text-foreground transition-colors duration-200 group-hover:text-olive sm:text-[13px]">
          {product.title}
        </h3>
        <p className="text-[12px] font-medium tabular-nums tracking-tight sm:text-sm">
          <Price amountPkr={price} compareAtPkr={compare} />
        </p>
        {colors.length > 0 ? (
          <div className="flex items-center gap-1 pt-0.5 sm:gap-1.5">
            {colors.length <= 5 ? (
              colors.map((item) => (
                <span
                  key={item.color}
                  title={item.color}
                  className="size-2 rounded-full border border-border/70 transition group-hover:scale-110 sm:size-2.5"
                  style={{ backgroundColor: item.hex }}
                />
              ))
            ) : (
              <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground sm:text-[11px]">
                {colors.length} colors
              </span>
            )}
          </div>
        ) : null}
      </Link>
    </div>
  );
}

export function ProductGrid({
  products,
  listId = "catalog",
  listName = "Catalog",
  denser = false,
}: {
  products: Product[];
  listId?: string;
  listName?: string;
  denser?: boolean;
}) {
  if (products.length === 0) {
    return (
      <EmptyCommerce
        title="Nothing matches these filters"
        description="Clear size, color, or price to see the full floor."
        ctaHref="/shop"
        ctaLabel="View all products"
      />
    );
  }
  return (
    <>
      <ViewItemListTracker products={products} listId={listId} listName={listName} />
      <div
        className={cn(
          "grid grid-cols-2 gap-x-2.5 gap-y-6 sm:gap-x-3 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4",
          denser && "xl:grid-cols-5 xl:gap-x-2.5 xl:gap-y-7",
        )}
      >
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            listId={listId}
            listName={listName}
          />
        ))}
      </div>
    </>
  );
}
