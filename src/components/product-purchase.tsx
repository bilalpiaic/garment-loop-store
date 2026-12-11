"use client";

import { useMemo, useState, type ReactNode } from "react";
import { imagesForColor, uniqueColors, type Product } from "@/lib/catalog";
import { ProductGallery } from "@/components/product-gallery";
import { ProductForm } from "@/components/product-form";

/** Owns colour selection so the gallery swaps when a shopper picks a colour. */
export function ProductPurchase({
  product,
  children,
}: {
  product: Product;
  children?: ReactNode;
}) {
  const colors = uniqueColors(product);
  const [color, setColor] = useState(colors[0]?.color ?? "");
  const galleryImages = useMemo(() => imagesForColor(product, color), [product, color]);

  return (
    <div className="grid items-start gap-5 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)] lg:gap-10 xl:gap-14">
      <ProductGallery key={`${product.id}:${color}`} images={galleryImages} title={product.title} />
      <div className="md:sticky md:top-28 md:self-start md:pb-8">
        {product.isNew ? (
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-olive">New arrival</p>
        ) : null}
        <h1 className="mt-1 font-serif text-[1.65rem] leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">
          {product.title}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground sm:mt-2">{product.subtitle}</p>
        <div className="mt-5 border-t border-border/50 pt-5 sm:mt-6">
          <ProductForm product={product} color={color} onColorChange={setColor} />
        </div>
        {children}
      </div>
    </div>
  );
}
