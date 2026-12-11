"use client";

import { useState } from "react";
import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { comparePrice, lowestPrice, uniqueColors } from "@/lib/catalog";
import { Price } from "@/components/price";
import { Button } from "@/components/ui/button";
import { StoreImage } from "@/components/store-image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function ProductQuickView({
  product,
  mobileStrip = false,
}: {
  product: Product;
  mobileStrip?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const price = lowestPrice(product);
  const compare = comparePrice(product);
  const image = product.images[0];
  const colors = uniqueColors(product);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            className={cn(
              "pointer-events-auto absolute inset-x-0 bottom-0 text-center font-medium uppercase text-cream",
              mobileStrip
                ? "bg-ink/80 px-2 py-2.5 text-[10px] tracking-[0.14em] opacity-100"
                : "translate-y-full bg-ink/90 px-3 py-2.5 text-[11px] tracking-[0.16em] opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100",
            )}
            aria-label={`Quick look at ${product.title}`}
          />
        }
      >
        Quick look
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden rounded-none border-border/60 p-0 sm:max-w-2xl sm:rounded-sm">
        <div className="grid sm:grid-cols-2">
          <div className="relative aspect-[3/4] bg-secondary sm:aspect-auto sm:min-h-[440px]">
            {image ? (
              <StoreImage
                src={image.src}
                alt={image.alt ?? product.title}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 100vw, 320px"
              />
            ) : null}
          </div>
          <div className="flex flex-col justify-between p-5 sm:p-6">
            <DialogHeader className="space-y-2 text-left">
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Quick look
              </p>
              <DialogTitle className="text-xl font-medium tracking-tight sm:text-2xl">
                {product.title}
              </DialogTitle>
              <DialogDescription className="line-clamp-2 text-sm text-muted-foreground">
                {product.subtitle}
              </DialogDescription>
              <div className="gold-rule mt-3 max-w-[4rem] opacity-70" />
              <p className="pt-2 text-base font-medium tabular-nums">
                <Price amountPkr={price} compareAtPkr={compare} />
              </p>
              {colors.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {colors.map((item) => (
                    <span
                      key={item.color}
                      title={item.color}
                      className="size-3 rounded-full border border-border/80"
                      style={{ backgroundColor: item.hex }}
                    />
                  ))}
                  <span className="text-[11px] text-muted-foreground">
                    {colors.length} color{colors.length === 1 ? "" : "s"}
                  </span>
                </div>
              ) : null}
            </DialogHeader>
            <div className="mt-8 flex flex-col gap-2">
              <Button
                className="btn-lux h-11 rounded-sm"
                nativeButton={false}
                render={<Link href={`/product/${product.slug}`} onClick={() => setOpen(false)} />}
              >
                View product
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-9 text-xs uppercase tracking-[0.12em]"
                onClick={() => setOpen(false)}
              >
                Keep browsing
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
