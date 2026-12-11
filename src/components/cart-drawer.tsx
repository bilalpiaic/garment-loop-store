"use client";

import Link from "next/link";
import { StoreImage } from "@/components/store-image";
import { useMemo } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getVariant } from "@/lib/catalog";
import { useCatalog } from "@/components/catalog-provider";
import { useCartStore } from "@/store/store";
import { Price } from "@/components/price";
import { site } from "@/lib/site";
import { shippingCostPkr } from "@/lib/money";
import { trackRemoveFromCart, variantToItem } from "@/lib/analytics";

export function CartDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {open ? (
        <SheetContent className="atelier-panel w-full max-w-full border-l border-champagne/25 sm:max-w-md">
          <SheetHeader>
            <p className="section-kicker px-4 text-champagne">Cart</p>
            <SheetTitle className="font-serif text-2xl font-normal tracking-tight">Your bag</SheetTitle>
          </SheetHeader>
          <CartLines compact onNavigate={() => onOpenChange(false)} />
          <CartSummary onNavigate={() => onOpenChange(false)} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

export function CartLines({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const items = useCartStore((state) => state.items);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const { products } = useCatalog();

  function onRemove(variantId: string, quantity: number) {
    const match = getVariant(variantId, products);
    if (match) {
      trackRemoveFromCart(variantToItem(match.product, match.variant, quantity));
    }
    removeItem(variantId);
  }

  function onDecrease(variantId: string, quantity: number) {
    if (quantity <= 1) {
      onRemove(variantId, quantity);
      return;
    }
    const match = getVariant(variantId, products);
    if (match) {
      trackRemoveFromCart(variantToItem(match.product, match.variant, 1));
    }
    setQuantity(variantId, quantity - 1);
  }

  if (items.length === 0) {
    return (
      <div className="px-4 py-8 text-center sm:py-10">
        <p className="font-serif text-xl tracking-tight sm:text-2xl">Your bag is empty</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Jackets, knits, and winter layers — guest checkout stays open.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Button
            className="btn-lux h-10 rounded-none bg-primary text-primary-foreground hover:bg-[color:var(--olive-jewel)] sm:rounded-sm"
            render={<Link href="/shop" onClick={onNavigate} />}
          >
            Shop all
          </Button>
          <Button
            variant="outline"
            className="btn-lux h-10 rounded-none sm:rounded-sm"
            render={<Link href="/collection/winter-collection" onClick={onNavigate} />}
          >
            Winter collection
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ul className={compact ? "flex-1 space-y-3 overflow-y-auto px-4" : "space-y-4"}>
      {items.map((item) => {
        const match = getVariant(item.variantId, products);
        if (!match) return null;
        const { product, variant } = match;
        const unit = variant.salePricePkr ?? variant.pricePkr;
        return (
          <li key={item.variantId} className="flex gap-3 border-b border-border/40 pb-3 last:border-0 last:pb-0">
            <Link
              href={`/product/${product.slug}`}
              onClick={onNavigate}
              className="relative size-20 shrink-0 overflow-hidden bg-muted sm:size-[5.5rem]"
            >
              <StoreImage
                src={product.images[0]?.src ?? ""}
                alt={product.title}
                fill
                className="object-cover"
                sizes="88px"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/product/${product.slug}`}
                    onClick={onNavigate}
                    className="text-sm font-medium leading-snug"
                  >
                    {product.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {variant.color} · {variant.size}
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  <Price amountPkr={unit * item.quantity} />
                </p>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <div className="inline-flex items-center border border-border/70">
                  <button
                    type="button"
                    className="flex size-10 items-center justify-center sm:size-9"
                    aria-label="Decrease quantity"
                    onClick={() => onDecrease(item.variantId, item.quantity)}
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm tabular-nums">{item.quantity}</span>
                  <button
                    type="button"
                    className="flex size-10 items-center justify-center sm:size-9"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity(item.variantId, item.quantity + 1)}
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  className="flex size-10 items-center justify-center text-muted-foreground hover:text-foreground sm:size-9"
                  aria-label="Remove"
                  onClick={() => onRemove(item.variantId, item.quantity)}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function CartSummary({
  onNavigate,
  checkoutHref = "/checkout",
}: {
  onNavigate?: () => void;
  checkoutHref?: string;
}) {
  const items = useCartStore((state) => state.items);
  const { products } = useCatalog();
  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => {
      const match = getVariant(item.variantId, products);
      if (!match) return sum;
      const unit = match.variant.salePricePkr ?? match.variant.pricePkr;
      return sum + unit * item.quantity;
    }, 0);
    const shipping = shippingCostPkr(subtotal, "PK");
    return { subtotal, shipping, total: subtotal + shipping };
  }, [items, products]);

  if (items.length === 0) {
    return null;
  }

  const freeGap = Math.max(0, site.freeShippingThresholdPkr - totals.subtotal);
  const freeProgress = Math.min(1, totals.subtotal / site.freeShippingThresholdPkr);

  return (
    <SheetFooter className="border-t border-border/60">
      <div className="space-y-1.5 text-sm">
        {freeGap > 0 ? (
          <div className="mb-2 space-y-1.5">
            <div className="h-1 overflow-hidden bg-border/60">
              <div
                className="h-full bg-champagne transition-[width] duration-500"
                style={{ width: `${freeProgress * 100}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Add <Price amountPkr={freeGap} /> more for free standard PK delivery
            </p>
          </div>
        ) : (
          <p className="mb-1 text-[11px] text-olive">Free standard Pakistani delivery unlocked</p>
        )}
        <div className="flex justify-between">
          <span className="text-muted-foreground">Subtotal</span>
          <span className="font-medium tabular-nums">
            <Price amountPkr={totals.subtotal} />
          </span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>Est. standard delivery (PK)</span>
          <span className="tabular-nums">
            {totals.shipping === 0 ? "Free" : <Price amountPkr={totals.shipping} />}
          </span>
        </div>
        <div className="flex justify-between border-t border-border/50 pt-2 text-base font-medium">
          <span>Total</span>
          <span className="tabular-nums">
            <Price amountPkr={totals.total} />
          </span>
        </div>
        <p className="pt-0.5 text-[11px] text-muted-foreground">
          Tax and express options are confirmed at checkout.
        </p>
      </div>
      <Button
        className="btn-lux btn-shimmer h-11 w-full rounded-none bg-primary text-primary-foreground hover:bg-[color:var(--olive-jewel)] sm:rounded-sm"
        render={<Link href={checkoutHref} onClick={onNavigate} />}
      >
        Checkout
      </Button>
    </SheetFooter>
  );
}
