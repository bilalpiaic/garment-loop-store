"use client";

import Link from "next/link";
import { comparePrice, lowestPrice, uniqueColors, type Product } from "@/lib/catalog";
import { Price, salePercentOff } from "@/components/price";
import { ProductQuickView } from "@/components/product-quick-view";
import { WishlistButton } from "@/components/wishlist-button";
import { EmptyCommerce } from "@/components/empty-commerce";
import { ViewItemListTracker } from "@/components/analytics/view-item-list-tracker";
import { StoreImage } from "@/components/store-image";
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
  const pct = salePercentOff(price, compare ?? undefined);

  function onSelect() {
    trackSelectItem(productToItem(product), listId, listName);
  }

  return (
    <div className="group block">
      <div className="relative aspect-[3/4] overflow-hidden rounded-none bg-secondary/40">
        <Link href={`/product/${product.slug}`} className="absolute inset-0" onClick={onSelect}>
          {primary ? (
            <StoreImage
              src={primary.src}
              alt={primary.alt ?? product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 16vw"
              className={cn(
                "object-cover transition duration-500 ease-out",
                secondary
                  ? "opacity-100 group-hover:opacity-0 group-active:opacity-0"
                  : "group-hover:scale-[1.04]",
              )}
            />
          ) : null}
          {secondary ? (
            <StoreImage
              src={secondary.src}
              alt={secondary.alt ?? product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 16vw"
              className="object-cover opacity-0 transition duration-500 ease-out group-hover:opacity-100 group-active:opacity-100"
            />
          ) : null}
        </Link>

        <div className="absolute top-0 left-0 z-10 flex flex-col">
          {pct ? (
            <span className="bg-[color:var(--copper)] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-cream">
              −{pct}%
            </span>
          ) : product.isNew ? (
            <span className="bg-olive px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-cream">
              New
            </span>
          ) : null}
          {pct && product.isNew ? (
            <span className="bg-cream/95 px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-charcoal">
              New
            </span>
          ) : null}
        </div>

        <div className="absolute top-1.5 right-1.5 z-10 sm:top-2 sm:right-2">
          <WishlistButton
            productId={product.id}
            variant="ghost"
            className="size-9 rounded-none border-0 bg-cream/85 text-ink shadow-none hover:bg-cream hover:text-olive sm:size-8"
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
        className="mt-2 block space-y-0.5 sm:mt-1.5"
        onClick={onSelect}
      >
        <h3 className="line-clamp-2 min-h-[2.5em] text-[11px] font-medium leading-snug tracking-tight text-foreground transition-colors duration-200 group-hover:text-olive sm:text-[12px] md:text-[13px]">
          {product.title}
        </h3>
        <p className="text-[13px] font-semibold tabular-nums tracking-tight md:text-sm">
          <Price amountPkr={price} compareAtPkr={compare} />
        </p>
        {colors.length > 1 ? (
          <div className="flex items-center gap-1 pt-0.5">
            {colors.length <= 5 ? (
              colors.map((item) => (
                <span
                  key={item.color}
                  title={item.color}
                  className="size-2 rounded-full border border-border/70"
                  style={{ backgroundColor: item.hex }}
                />
              ))
            ) : (
              <span className="text-[10px] text-muted-foreground">{colors.length} colours</span>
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
        description="Clear size, colour, or price to see the full floor."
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
          /* Khaddi-style dense product wall — 2 phone / 3 tablet / 4 desktop; denser caps at 5 */
          "grid grid-cols-2 gap-x-2.5 gap-y-6 sm:gap-x-3 sm:gap-y-7 md:grid-cols-3 md:gap-x-3.5 md:gap-y-8 lg:grid-cols-4 lg:gap-x-4 lg:gap-y-9",
          denser && "xl:grid-cols-5 xl:gap-x-3 xl:gap-y-7",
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
