"use client";

import Image from "next/image";
import Link from "next/link";
import { comparePrice, lowestPrice, uniqueColors, type Product } from "@/lib/catalog";
import { Price } from "@/components/price";
import { ProductQuickView } from "@/components/product-quick-view";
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
      <div className="relative aspect-[3/4] overflow-hidden rounded-none bg-secondary/60 sm:rounded-sm">
        <Link href={`/product/${product.slug}`} className="absolute inset-0" onClick={onSelect}>
          {primary ? (
            <Image
              src={primary.src}
              alt={primary.alt ?? product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
              className={cn(
                "object-cover transition duration-500 ease-out",
                secondary
                  ? "opacity-100 group-hover:opacity-0"
                  : "group-hover:scale-[1.04]",
              )}
            />
          ) : null}
          {secondary ? (
            <Image
              src={secondary.src}
              alt={secondary.alt ?? product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
              className="object-cover opacity-0 transition duration-500 ease-out group-hover:opacity-100"
            />
          ) : null}
        </Link>

        <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
          {product.isNew ? (
            <span className="bg-cream/95 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-charcoal">
              New
            </span>
          ) : null}
          {compare ? (
            <span className="bg-copper px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-cream">
              Sale
            </span>
          ) : null}
        </div>

        <div className="absolute inset-x-0 bottom-0 z-10">
          <ProductQuickView product={product} />
        </div>
      </div>

      <Link
        href={`/product/${product.slug}`}
        className="mt-2.5 block space-y-1"
        onClick={onSelect}
      >
        <h3 className="text-[13px] font-medium leading-snug tracking-tight text-foreground transition-colors duration-200 group-hover:text-olive sm:text-sm">
          {product.title}
        </h3>
        <p className="text-sm font-medium tabular-nums tracking-tight">
          <Price amountPkr={price} compareAtPkr={compare} />
        </p>
        {colors.length > 0 ? (
          <div className="flex items-center gap-1.5 pt-0.5">
            {colors.length <= 5 ? (
              colors.map((item) => (
                <span
                  key={item.color}
                  title={item.color}
                  className="size-2.5 rounded-full border border-border/80"
                  style={{ backgroundColor: item.hex }}
                />
              ))
            ) : (
              <span className="text-[11px] text-muted-foreground">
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
      <div className="border border-dashed border-border/70 px-6 py-16 text-center">
        <p className="font-serif text-2xl">Nothing matches these filters</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Try clearing size, color, or price to see the full floor.
        </p>
        <Link href="/shop" className="mt-4 inline-block text-sm underline underline-offset-4">
          View all products
        </Link>
      </div>
    );
  }
  return (
    <>
      <ViewItemListTracker products={products} listId={listId} listName={listName} />
      <div
        className={cn(
          "grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 lg:grid-cols-4",
          denser && "xl:grid-cols-5 xl:gap-x-3",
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
