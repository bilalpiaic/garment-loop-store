"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { categories as seedCategories, collections as seedCollections } from "@/lib/catalog";
import { useCatalog } from "@/components/catalog-provider";
import { useCartStore, usePreferenceStore } from "@/store/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { SearchDialog } from "@/components/search-dialog";
import { CartDrawer } from "@/components/cart-drawer";
import { StickyBagBar } from "@/components/sticky-bag-bar";
import { cn } from "@/lib/utils";
import { DEFAULT_CHROME, type StorefrontChrome } from "@/lib/identity";

export function SiteHeader({
  customerEmail,
  chrome,
}: {
  customerEmail?: string;
  chrome?: StorefrontChrome;
}) {
  const config = chrome ?? DEFAULT_CHROME;
  const siteName = config.siteName || "GarmentLoop";
  const nav = config.navbarLinks.length
    ? config.navbarLinks
    : DEFAULT_CHROME.navbarLinks;
  const catalog = useCatalog();
  const allCategories = catalog.categories.length ? catalog.categories : seedCategories;
  const collections = catalog.collections.length ? catalog.collections : seedCollections;
  const categories =
    config.navbarCategorySlugs.length > 0
      ? config.navbarCategorySlugs
          .map((slug) => allCategories.find((category) => category.slug === slug))
          .filter((category): category is (typeof allCategories)[number] => Boolean(category))
      : allCategories;
  const items = useCartStore((state) => state.items);
  const hydrated = useHydrated();
  const currency = usePreferenceStore((state) => state.currency);
  const setCurrency = usePreferenceStore((state) => state.setCurrency);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const count = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const announcement = config.announcement.trim();
  // Aggressive mobile shorten — wide tracking + uppercase overflows ~375 quickly.
  const announcementShort =
    announcement.length > 30 ? `${announcement.slice(0, 28).trimEnd()}…` : announcement;

  return (
    <>
      {announcement ? (
        <div className="bg-[color:var(--olive-deep)] text-cream">
          <p className="page-shell truncate py-1.5 text-center text-[10px] tracking-[0.08em] uppercase text-cream/90 sm:overflow-visible sm:whitespace-normal sm:py-2 sm:text-[11px] sm:tracking-[0.16em] md:tracking-[0.2em]">
            <span className="sm:hidden">{announcementShort}</span>
            <span className="hidden sm:inline">{announcement}</span>
          </p>
        </div>
      ) : null}
      <header className="glass-header sticky top-0 z-40">
        <div className="page-shell flex h-14 items-center justify-between gap-2 sm:h-[4.25rem] sm:gap-3">
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 shrink-0 lg:hidden"
                    aria-label="Open menu"
                  />
                }
              >
                <Menu className="size-5" />
              </SheetTrigger>
              {mobileOpen ? (
                <SheetContent
                  side="left"
                  className="flex w-[min(100%,20rem)] flex-col border-r border-champagne/30 bg-[color:var(--cream)] p-0 sm:max-w-sm"
                >
                  <SheetHeader className="border-b border-border/50 bg-[color:var(--olive-deep)] px-5 py-5 text-left">
                    <SheetTitle className="font-serif text-2xl font-normal tracking-[0.04em] text-cream">
                      {siteName}
                    </SheetTitle>
                    {config.tagline ? (
                      <p className="text-[10px] uppercase tracking-[0.18em] text-cream/65">
                        {config.tagline}
                      </p>
                    ) : null}
                  </SheetHeader>
                  <nav className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
                    <div className="space-y-0.5">
                      {nav.map((item) => (
                        <Link
                          key={`${item.href}-${item.label}`}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className="nav-link block px-2 py-3 text-[15px] text-ink"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                    <p className="mt-6 px-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                      Categories
                    </p>
                    <div className="mt-1.5 space-y-0.5">
                      {categories.map((category) => (
                        <Link
                          key={category.slug}
                          href={`/category/${category.slug}`}
                          onClick={() => setMobileOpen(false)}
                          className="block px-2 py-2.5 text-sm text-foreground/90 hover:text-olive"
                        >
                          {category.name}
                        </Link>
                      ))}
                    </div>
                    {config.showCollectionsInNav ? (
                      <>
                        <p className="mt-5 px-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                          Collections
                        </p>
                        <div className="mt-1.5 space-y-0.5 pb-4">
                          {collections.map((collection) => (
                            <Link
                              key={collection.slug}
                              href={`/collection/${collection.slug}`}
                              onClick={() => setMobileOpen(false)}
                              className="block px-2 py-2.5 text-sm text-foreground/90 hover:text-olive"
                            >
                              {collection.name}
                            </Link>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </nav>
                  <div className="mt-auto border-t border-border/55 bg-[color:var(--ivory)] px-4 py-3">
                    <div className="mb-3 flex overflow-hidden border border-border/70 text-[11px] font-medium">
                      {(["PKR", "USD"] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setCurrency(code)}
                          className={cn(
                            "flex-1 px-2.5 py-1.5",
                            currency === code
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground",
                          )}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                    <Link
                      href={customerEmail ? "/account" : "/account/login"}
                      onClick={() => setMobileOpen(false)}
                      className="block text-sm font-medium text-olive"
                    >
                      {customerEmail ? "Account" : "Sign in"}
                    </Link>
                  </div>
                </SheetContent>
              ) : null}
            </Sheet>
            <Link
              href="/"
              className="max-w-[9.5rem] truncate font-serif text-[1.25rem] tracking-tight text-ink transition-colors hover:text-olive sm:max-w-[14rem] sm:text-[1.55rem] lg:max-w-none lg:text-[1.7rem]"
            >
              {siteName}
            </Link>
          </div>
          <nav className="hidden items-center gap-5 text-sm xl:gap-8 lg:flex">
            {nav.map((item) => (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className="nav-link text-foreground/85 hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
            <div className="group relative">
              <button type="button" className="nav-link text-foreground/85 hover:text-ink">
                Categories
              </button>
              <div className="invisible absolute left-0 top-full z-50 min-w-48 border border-champagne/25 bg-popover p-2 opacity-0 shadow-[0_18px_40px_-24px_rgba(14,22,18,0.45)] transition duration-300 group-hover:visible group-hover:opacity-100">
                {categories.map((category) => (
                  <Link
                    key={category.slug}
                    href={`/category/${category.slug}`}
                    className="block px-3 py-2 text-sm hover:bg-muted"
                  >
                    {category.name}
                  </Link>
                ))}
                {config.showCollectionsInNav
                  ? collections.map((collection) => (
                      <Link
                        key={collection.slug}
                        href={`/collection/${collection.slug}`}
                        className="block px-3 py-2 text-sm hover:bg-muted"
                      >
                        {collection.name}
                      </Link>
                    ))
                  : null}
              </div>
            </div>
          </nav>
          <div className="flex shrink-0 items-center gap-0 sm:gap-0.5">
            <div className="mr-1 hidden overflow-hidden border text-[11px] font-medium md:flex">
              {(["PKR", "USD"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={cn(
                    "px-2.5 py-1.5",
                    currency === code ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Search"
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-11 sm:size-9")}
              onClick={() => setSearchOpen(true)}
            >
              <Search className="size-5" />
            </button>
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-11 sm:size-9")}
            >
              <Heart className="size-5" />
            </Link>
            <Link
              href={customerEmail ? "/account" : "/account/login"}
              aria-label={customerEmail ? "Account" : "Sign in"}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "hidden size-11 sm:inline-flex sm:size-9",
              )}
            >
              <User className="size-5" />
            </Link>
            <button
              type="button"
              aria-label="Cart"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "relative size-11 sm:size-9",
              )}
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag className="size-5" />
              {hydrated && count > 0 ? (
                <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-champagne text-[10px] font-semibold text-ink sm:top-1 sm:right-1">
                  {count}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </header>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />
      <StickyBagBar onOpen={() => setCartOpen(true)} />
    </>
  );
}
