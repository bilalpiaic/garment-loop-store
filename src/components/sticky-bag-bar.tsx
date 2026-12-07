"use client";

import { ShoppingBag } from "lucide-react";
import { useMemo } from "react";
import { useCartStore } from "@/store/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { Price } from "@/components/price";
import { getVariant } from "@/lib/catalog";
import { useCatalog } from "@/components/catalog-provider";
import { cn } from "@/lib/utils";

/** Mobile-first sticky bag strip — commercial fashion ecommerce pattern. */
export function StickyBagBar({
  onOpen,
  className,
}: {
  onOpen: () => void;
  className?: string;
}) {
  const hydrated = useHydrated();
  const items = useCartStore((state) => state.items);
  const { products } = useCatalog();

  const { count, subtotal } = useMemo(() => {
    let qty = 0;
    let sum = 0;
    for (const item of items) {
      qty += item.quantity;
      const match = getVariant(item.variantId, products);
      if (!match) continue;
      const unit = match.variant.salePricePkr ?? match.variant.pricePkr;
      sum += unit * item.quantity;
    }
    return { count: qty, subtotal: sum };
  }, [items, products]);

  if (!hydrated || count === 0) return null;

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-champagne/30 bg-[color:var(--olive-deep)] px-3 pt-2.5 text-cream shadow-[0_-8px_24px_-12px_rgba(14,22,18,0.45)] safe-pb-bar sm:px-4 sm:pt-3 md:hidden",
        className,
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-11 w-full items-center justify-between gap-2 sm:gap-3"
        aria-label="Open bag"
      >
        <span className="inline-flex items-center gap-2.5 text-sm font-medium">
          <span className="relative">
            <ShoppingBag className="size-5" />
            <span className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-champagne text-[10px] font-semibold text-ink">
              {count}
            </span>
          </span>
          View bag
        </span>
        <span className="text-sm font-semibold tabular-nums">
          <Price amountPkr={subtotal} emphasizeSale={false} className="text-cream" />
        </span>
      </button>
    </div>
  );
}
