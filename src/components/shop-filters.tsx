"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { allColors, allSizes } from "@/lib/catalog";
import { useCatalog } from "@/components/catalog-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
  const [filtersOpen, setFiltersOpen] = useState(false);

  const selectedColors = parseList(params.get("color"));
  const selectedSizes = parseList(params.get("size"));
  const selectedCategories = parseList(params.get("category"));
  const saleOnly = params.get("sale") === "1" || params.get("sale") === "true";
  const hasFilters = Boolean(params.toString());
  const facetCount =
    selectedColors.length +
    selectedSizes.length +
    selectedCategories.length +
    (params.get("maxPrice") ? 1 : 0) +
    (saleOnly ? 1 : 0);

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
      className="h-10 min-w-0 border-0 border-b border-border/70 bg-transparent px-0 pr-6 text-sm focus:outline-none"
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
      className="h-10 min-w-0 border-0 border-b border-border/70 bg-transparent px-0 pr-6 text-sm focus:outline-none"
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
      <FacetGroup label="Offers">
        <FacetChip
          active={saleOnly}
          onClick={() => setSingle("sale", saleOnly ? "" : "1")}
          label="On sale"
        />
      </FacetGroup>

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
              className="h-9 min-h-9 px-2 text-[10px] uppercase tracking-[0.14em] sm:px-2.5 sm:text-xs"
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
      <div className="sticky top-14 z-20 -mx-4 mb-4 border-b border-border/60 bg-[color:var(--cream)]/96 px-4 backdrop-blur-md sm:top-[4.25rem] sm:-mx-5 sm:px-5 lg:col-span-2 lg:mx-0 lg:mb-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 border-b border-border/40 py-2.5 sm:gap-x-3 lg:border-b lg:border-border/55 lg:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {typeof resultCount === "number" ? (
              <p className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:block sm:text-sm">
                {resultCount} result{resultCount === 1 ? "" : "s"}
              </p>
            ) : null}
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    className="h-10 gap-1.5 rounded-none border-border/80 px-2.5 text-[11px] font-medium uppercase tracking-[0.1em] sm:px-3 sm:text-xs sm:tracking-[0.12em] lg:hidden"
                  />
                }
              >
                <SlidersHorizontal className="size-3.5" />
                Filters
                {facetCount > 0 ? (
                  <span className="ml-0.5 inline-flex size-5 items-center justify-center bg-olive text-[10px] font-semibold text-cream">
                    {facetCount}
                  </span>
                ) : null}
              </SheetTrigger>
              <SheetContent
                side="left"
                className="flex w-[min(100%,22rem)] flex-col border-r border-champagne/30 bg-[color:var(--cream)] p-0 sm:max-w-sm"
              >
                <SheetHeader className="border-b border-border/50 px-5 py-4 text-left">
                  <SheetTitle className="font-serif text-xl font-normal tracking-tight">
                    Filters
                  </SheetTitle>
                  <p className="text-[11px] text-muted-foreground">
                    Refine the product wall
                  </p>
                </SheetHeader>
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                  <FacetGroup label="Price">
                    <div className="w-full">{priceSelect}</div>
                  </FacetGroup>
                  {facets}
                </div>
                <SheetFooter className="border-t border-border/55 px-4 py-3 safe-pb-bar">
                  <div className="flex w-full gap-2">
                    {hasFilters ? (
                      <Button
                        variant="outline"
                        className="h-11 flex-1 rounded-none"
                        onClick={() => {
                          router.push(basePath);
                          setFiltersOpen(false);
                        }}
                      >
                        Clear
                      </Button>
                    ) : null}
                    <Button
                      className="h-11 min-w-0 flex-[1.4] rounded-none bg-primary text-primary-foreground"
                      onClick={() => setFiltersOpen(false)}
                    >
                      <span className="truncate">
                        Show results
                        {typeof resultCount === "number" ? ` · ${resultCount}` : ""}
                      </span>
                    </Button>
                  </div>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            {sortSelect}
            <span className="hidden min-w-0 md:inline-flex">{priceSelect}</span>
            {hasFilters ? (
              <Button
                variant="ghost"
                className="hidden h-9 px-2 text-[10px] uppercase tracking-[0.14em] lg:inline-flex sm:text-xs"
                onClick={() => router.push(basePath)}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Desktop left rail */}
      <aside className="hidden lg:block lg:sticky lg:top-28 lg:self-start">
        <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Filters
        </p>
        <div className="space-y-5 border-r border-border/45 pr-5 xl:pr-6">
          <FacetGroup label="Price">
            <div className="w-full">{priceSelect}</div>
          </FacetGroup>
          {facets}
        </div>
      </aside>
    </div>
  );
}

function FacetGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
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
        "min-h-9 border px-3 py-1.5 text-[11px] tracking-wide transition sm:text-xs",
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
