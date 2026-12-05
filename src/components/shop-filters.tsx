"use client";

import type { ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { allColors, allSizes } from "@/lib/catalog";
import { useCatalog } from "@/components/catalog-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function parseList(value: string | null) {
  if (!value) return [] as string[];
  return value.split(",").map((part) => part.trim()).filter(Boolean);
}

export function ShopFilters({
  basePath = "/shop",
  hideCategory = false,
  resultCount,
  layout = "rail",
}: {
  basePath?: string;
  hideCategory?: boolean;
  /** When set, shows result count next to sort in the toolbar. */
  resultCount?: number;
  /** `rail` = left facets + top toolbar (PLP). `stacked` = compact block (collections). */
  layout?: "rail" | "stacked";
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { products, categories } = useCatalog();

  const selectedColors = parseList(params.get("color"));
  const selectedSizes = parseList(params.get("size"));
  const selectedCategories = parseList(params.get("category"));
  const hasFilters = Boolean(params.toString());

  function push(next: URLSearchParams) {
    const query = next.toString();
    router.push(query ? `${basePath}?${query}` : basePath);
  }

  function toggleFacet(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    const current = parseList(next.get(key));
    const updated = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    if (updated.length) next.set(key, updated.join(","));
    else next.delete(key);
    push(next);
  }

  function setSingle(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    push(next);
  }

  const sortSelect = (
    <select
      className="h-9 border-0 border-b border-border/70 bg-transparent px-0 pr-6 text-sm focus:outline-none"
      value={params.get("sort") ?? ""}
      onChange={(event) => setSingle("sort", event.target.value)}
      aria-label="Sort products"
    >
      <option value="">Featured</option>
      <option value="newest">Newest</option>
      <option value="price-asc">Price · low to high</option>
      <option value="price-desc">Price · high to low</option>
    </select>
  );

  const priceSelect = (
    <select
      className="h-9 border-0 border-b border-border/70 bg-transparent px-0 pr-6 text-sm focus:outline-none"
      value={params.get("maxPrice") ?? ""}
      onChange={(event) => setSingle("maxPrice", event.target.value)}
      aria-label="Filter by price"
    >
      <option value="">Any price</option>
      <option value="4000">Under PKR 4,000</option>
      <option value="10000">Under PKR 10,000</option>
      <option value="16000">Under PKR 16,000</option>
    </select>
  );

  const facets = (
    <>
      {!hideCategory ? (
        <FacetGroup label="Category">
          {categories.map((category) => (
            <FacetChip
              key={category.slug}
              active={selectedCategories.includes(category.slug)}
              onClick={() => toggleFacet("category", category.slug)}
              label={category.name}
            />
          ))}
        </FacetGroup>
      ) : null}

      <FacetGroup label="Color">
        {allColors(products).map((color) => (
          <FacetChip
            key={color}
            active={selectedColors.includes(color)}
            onClick={() => toggleFacet("color", color)}
            label={color}
          />
        ))}
      </FacetGroup>

      <FacetGroup label="Size">
        {allSizes(products).map((size) => (
          <FacetChip
            key={size}
            active={selectedSizes.includes(size)}
            onClick={() => toggleFacet("size", size)}
            label={size}
          />
        ))}
      </FacetGroup>
    </>
  );

  if (layout === "stacked") {
    return (
      <div className="mb-5 space-y-3 border-y border-border/55 py-3 sm:mb-6 sm:space-y-4 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {typeof resultCount === "number" ? (
              <p className="text-xs text-muted-foreground sm:text-sm">
                {resultCount} result{resultCount === 1 ? "" : "s"}
              </p>
            ) : null}
            {sortSelect}
            {priceSelect}
          </div>
          {hasFilters ? (
            <Button
              variant="ghost"
              className="h-7 px-1.5 text-[10px] uppercase tracking-[0.14em] sm:h-8 sm:px-2 sm:text-xs"
              onClick={() => router.push(basePath)}
            >
              Clear
            </Button>
          ) : null}
        </div>
        <div className="space-y-3 sm:space-y-4">{facets}</div>
      </div>
    );
  }

  return (
    <div className="lg:contents">
      <div className="sticky top-14 z-20 -mx-3 mb-4 border-b border-border/60 bg-[color:var(--cream)]/96 px-3 backdrop-blur-md sm:top-[4.25rem] sm:-mx-4 sm:px-4 lg:col-span-2 lg:mx-0 lg:mb-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 py-2.5 lg:border-b lg:border-border/55 lg:py-3">
          <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
            {typeof resultCount === "number" ? (
              <p className="text-xs text-muted-foreground sm:text-sm">
                {resultCount} result{resultCount === 1 ? "" : "s"}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {sortSelect}
            {priceSelect}
            {hasFilters ? (
              <Button
                variant="ghost"
                className="h-7 px-1.5 text-[10px] uppercase tracking-[0.14em] sm:h-8 sm:px-2 sm:text-xs"
                onClick={() => router.push(basePath)}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        {/* Mobile / tablet: compact facet strip */}
        <div className="max-h-[38vh] space-y-2.5 overflow-y-auto py-2.5 lg:hidden">{facets}</div>
      </div>

      {/* Desktop left rail */}
      <aside className="hidden lg:block lg:sticky lg:top-28 lg:self-start">
        <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Filters
        </p>
        <div className="space-y-5 border-r border-border/45 pr-5 xl:pr-6">{facets}</div>
      </aside>
    </div>
  );
}

function FacetGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
      <div className="flex flex-wrap gap-1 sm:gap-1.5">{children}</div>
    </div>
  );
}

function FacetChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "border px-2 py-0.5 text-[10px] tracking-wide transition sm:px-2.5 sm:py-1 sm:text-[11px]",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border/70 bg-transparent text-foreground hover:border-foreground/50",
      )}
      aria-pressed={active}
    >
      {label}
    </button>
  );
}
