"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  uniqueColors,
  uniqueSizes,
  type Product,
  type ProductVariant,
} from "@/lib/catalog";
import { useCartStore } from "@/store/store";
import { cn } from "@/lib/utils";
import { Price } from "@/components/price";
import { WishlistButton } from "@/components/wishlist-button";
import { trackAddToCart, variantToItem } from "@/lib/analytics";

export function ProductForm({ product }: { product: Product }) {
  const colors = uniqueColors(product);
  const sizes = uniqueSizes(product);
  const addItem = useCartStore((state) => state.addItem);
  const router = useRouter();
  const [color, setColor] = useState(colors[0]?.color ?? "");
  const [size, setSize] = useState(() => {
    const firstInStock = product.variants.find(
      (item) => item.color === (colors[0]?.color ?? "") && item.stock > 0,
    );
    if (firstInStock) return firstInStock.size;
    return sizes.length === 1 ? sizes[0] : "";
  });

  const variant: ProductVariant | undefined = useMemo(
    () => product.variants.find((item) => item.color === color && item.size === size),
    [product.variants, color, size],
  );

  const selected = Boolean(color && size);
  const inStock = (variant?.stock ?? 0) > 0;
  const price = variant?.salePricePkr ?? variant?.pricePkr ?? product.variants[0]?.salePricePkr ?? product.variants[0]?.pricePkr ?? 0;
  const compare = variant?.salePricePkr ? variant.pricePkr : undefined;

  const [bagPulse, setBagPulse] = useState(false);

  function addToCart(goToCheckout = false) {
    if (!variant) {
      toast.error("Choose a color and size.");
      return;
    }
    if (!inStock) {
      toast.error("That size is out of stock.");
      return;
    }
    addItem(variant.id, 1);
    trackAddToCart(variantToItem(product, variant, 1));
    setBagPulse(true);
    window.setTimeout(() => setBagPulse(false), 450);
    toast.success(`${product.title} added to bag.`);
    if (goToCheckout) {
      router.push("/checkout");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xl font-medium tabular-nums tracking-tight sm:text-2xl">
          <Price amountPkr={price} compareAtPkr={compare} />
        </p>
        {selected && variant ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {inStock
              ? variant.stock <= 5
                ? `Only ${variant.stock} left`
                : "In stock · ships in 2–4 days"
              : "Out of stock"}
          </p>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">Select a size to check availability.</p>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Color{color ? ` · ${color}` : ""}
        </legend>
        <div className="flex flex-wrap gap-2">
          {colors.map((item) => (
            <button
              key={item.color}
              type="button"
              onClick={() => setColor(item.color)}
              className={cn(
                "flex items-center gap-2 border px-3 py-1.5 text-sm",
                color === item.color ? "border-foreground" : "border-border hover:border-foreground/40",
              )}
              aria-pressed={color === item.color}
            >
              <span
                className="size-3.5 rounded-full border border-border/80"
                style={{ backgroundColor: item.hex }}
              />
              {item.color}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Size{size ? ` · ${size}` : ""}
        </legend>
        <div className="flex flex-wrap gap-2">
          {sizes.map((item) => {
            const option = product.variants.find((v) => v.color === color && v.size === item);
            const soldOut = (option?.stock ?? 0) <= 0;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setSize(item)}
                disabled={soldOut}
                className={cn(
                  "min-w-11 border px-3 py-2 text-sm",
                  size === item ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40",
                  soldOut && "cursor-not-allowed opacity-40 line-through",
                )}
              >
                {item}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-stretch">
        <button
          type="button"
          data-testid="add-to-bag"
          className={cn(
            "btn-lux btn-shimmer h-12 flex-[1.4] rounded-sm px-6 text-sm font-medium",
            bagPulse && "bag-pulse",
            selected && inStock
              ? "bg-primary text-primary-foreground hover:bg-[color:var(--olive-jewel)]"
              : "bg-primary/40 text-primary-foreground",
          )}
          onClick={() => addToCart(false)}
        >
          Add to bag
        </button>
        <button
          type="button"
          data-testid="buy-now"
          className="btn-lux h-12 flex-1 rounded-sm border border-border bg-background px-6 text-sm font-medium hover:border-olive hover:bg-secondary"
          onClick={() => addToCart(true)}
        >
          Buy now
        </button>
        <WishlistButton productId={product.id} />
      </div>
      <p className="text-xs text-muted-foreground">
        Cash on delivery available in Pakistan. Questions? Message us on WhatsApp after you order.
      </p>
    </div>
  );
}
