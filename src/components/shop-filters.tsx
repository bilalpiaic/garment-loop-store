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
      <div className="mb-6 space-y-4 border-y border-border/60 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            {typeof resultCount === "number" ? (
              <p className="text-sm text-muted-foreground">
                {resultCount} result{resultCount === 1 ? "" : "s"}
              </p>
            ) : null}
            {sortSelect}
            {priceSelect}
          </div>
          {hasFilters ? (
            <Button
              variant="ghost"
              className="h-8 px-2 text-xs uppercase tracking-[0.12em]"
              onClick={() => router.push(basePath)}
            >
              Clear
            </Button>
          ) : null}
        </div>
        <div className="space-y-4">{facets}</div>
      </div>
    );
  }

  return (
    <div className="lg:contents">
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-border/60 bg-[color:var(--cream)]/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:col-span-2 lg:mx-0 lg:mb-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 py-3 lg:border-b lg:border-border/60">
          <div className="flex flex-wrap items-baseline gap-3">
            {typeof resultCount === "number" ? (
              <p className="text-sm text-muted-foreground">
                {resultCount} result{resultCount === 1 ? "" : "s"}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {sortSelect}
            {priceSelect}
            {hasFilters ? (
              <Button
                variant="ghost"
                className="h-8 px-2 text-xs uppercase tracking-[0.12em]"
                onClick={() => router.push(basePath)}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        {/* Mobile / tablet: horizontal facet strip */}
        <div className="space-y-3 py-3 lg:hidden">{facets}</div>
      </div>

      {/* Desktop left rail */}
      <aside className="hidden lg:block lg:sticky lg:top-28 lg:self-start">
        <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Filters
        </p>
        <div className="space-y-6 border-r border-border/50 pr-6">{facets}</div>
      </aside>
    </div>
  );
}

function FacetGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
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
        "border px-2.5 py-1 text-[11px] tracking-wide transition",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border/80 bg-transparent text-foreground hover:border-foreground/50",
      )}
      aria-pressed={active}
    >
      {label}
    </button>
  );
}
