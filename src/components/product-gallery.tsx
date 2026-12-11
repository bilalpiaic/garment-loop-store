"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/lib/catalog";
import { StoreImage } from "@/components/store-image";

export function ProductGallery({ images, title }: { images: ProductImage[]; title: string }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];

  if (!current) {
    return <div className="aspect-[3/4] bg-muted/60" />;
  }

  return (
    <div className="flex flex-col gap-2 lg:flex-row-reverse lg:gap-3">
      <div className="relative aspect-[3/4] min-w-0 flex-1 overflow-hidden bg-secondary/40 md:aspect-[4/5] lg:aspect-[3/4]">
        <StoreImage
          src={current.src}
          alt={current.alt || title}
          fill
          priority
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 60vw, 55vw"
          className="object-cover"
          onError={() => {
            if (active < images.length - 1) {
              setActive(active + 1);
            }
          }}
        />
      </div>
      {images.length > 1 ? (
        <div className="rail-scroll flex gap-2 overflow-x-auto pb-0.5 lg:w-16 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden xl:w-[4.5rem]">
          {images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                "relative aspect-square size-16 shrink-0 overflow-hidden border sm:size-[4.25rem] lg:w-full lg:size-auto",
                index === active ? "border-foreground" : "border-transparent opacity-65 hover:opacity-100",
              )}
              aria-label={`View image ${index + 1}`}
            >
              <StoreImage
                src={image.src}
                alt={image.alt || `${title} thumbnail ${index + 1}`}
                fill
                className="object-cover"
                sizes="72px"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
