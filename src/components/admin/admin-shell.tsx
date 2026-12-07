"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LogOut, Menu, Plus, Store, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, ADMIN_NAV_GROUPS } from "@/lib/admin-nav";
import { can, roleLabel, type Role } from "@/lib/roles";
import { Button } from "@/components/ui/button";

export function AdminShell({
  user,
  siteName = "GarmentLoop",
  children,
}: {
  user: { name: string; email: string; role: Role };
  siteName?: string;
  children: React.ReactNode;
}) {
  const brand = siteName.trim() || "GarmentLoop";
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const items = useMemo(
    () => ADMIN_NAV.filter((item) => can(user.role, item.permission)),
    [user.role],
  );

  const groups = useMemo(
    () =>
      ADMIN_NAV_GROUPS.map((group) => ({
        group,
        items: items.filter((item) => item.group === group),
      })).filter((entry) => entry.items.length > 0),
    [items],
  );

  const pageLabel =
    items.find((item) =>
      item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href),
    )?.label ?? "Console";

  async function signOut() {
    setPending(true);
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
    return (
      <>
        {groups.map(({ group, items: groupItems }) => (
          <div key={group} className="space-y-1">
            <p className="px-3 pb-1 pt-3 text-[10px] font-medium uppercase tracking-[0.18em] text-champagne/55">
              {group}
            </p>
            {groupItems.map((item) => {
              const active =
                item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all duration-200",
                    active
                      ? "bg-[color-mix(in_oklab,var(--champagne)_16%,transparent)] text-cream shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--champagne)_28%,transparent)]"
                      : "text-cream/65 hover:bg-[color-mix(in_oklab,var(--cream)_6%,transparent)] hover:text-cream",
                  )}
                >
                  <span
                    className={cn(
                      "absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-champagne transition-opacity",
                      active ? "opacity-100" : "opacity-0 group-hover:opacity-40",
                    )}
                  />
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      active ? "text-champagne" : "text-cream/45 group-hover:text-cream/75",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </>
    );
  }

  return (
    <div className="admin-canvas flex min-h-full">
      <aside className="admin-sidebar hidden w-[15.5rem] shrink-0 flex-col md:flex lg:w-64">
        <div className="border-b border-cream/10 px-5 py-5">
          <p className="font-serif text-2xl tracking-tight text-cream">{brand}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-champagne/75">Atelier desk</p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          <NavLinks />
        </nav>
        <div className="border-t border-cream/10 px-4 py-4">
          <div className="rounded-xl bg-[color-mix(in_oklab,var(--cream)_5%,transparent)] px-3 py-3 ring-1 ring-cream/10">
            <p className="truncate text-sm font-medium text-cream">{user.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-cream/45">{user.email}</p>
            <p className="mt-2 inline-flex rounded-full bg-champagne/15 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-champagne">
              {roleLabel(user.role)}
            </p>
            <button
              type="button"
              className="mt-3 inline-flex items-center gap-1.5 text-xs text-cream/70 transition hover:text-cream"
              onClick={signOut}
              disabled={pending}
            >
              <LogOut className="size-3.5" />
              {pending ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="admin-topbar sticky top-0 z-30 flex items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4 md:px-7">
          <div className="md:hidden">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 gap-1.5 border-champagne/35 bg-cream/70"
              aria-expanded={menuOpen}
              aria-controls="admin-mobile-nav"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
              <span className="hidden sm:inline">{menuOpen ? "Close" : "Menu"}</span>
            </Button>
          </div>
          <div className="min-w-0 flex-1">
            <p className="hidden text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:block">
              Back office
            </p>
            <p className="truncate font-serif text-base tracking-tight text-ink sm:text-lg md:text-xl">
              {pageLabel}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-cream/60 px-3 py-1.5 text-xs text-muted-foreground transition hover:border-olive/40 hover:text-olive"
            >
              <Store className="size-3.5" />
              <span className="hidden sm:inline">View store</span>
            </Link>
            <Button
              size="sm"
              className="btn-lux hidden h-9 gap-1.5 border-0 bg-olive text-cream hover:bg-[color:var(--olive-jewel)] md:inline-flex"
              nativeButton={false}
              render={<Link href="/admin/products/new" />}
            >
              <Plus className="size-3.5" />
              Add product
            </Button>
            <button
              type="button"
              className="text-xs text-muted-foreground underline-offset-4 hover:underline md:hidden"
              onClick={signOut}
              disabled={pending}
            >
              Sign out
            </button>
          </div>
        </header>

        {menuOpen ? (
          <nav
            id="admin-mobile-nav"
            className="space-y-1 border-b border-champagne/20 bg-[color-mix(in_oklab,var(--ink)_96%,black)] px-3 py-3 text-cream md:hidden"
          >
            <NavLinks onNavigate={() => setMenuOpen(false)} />
          </nav>
        ) : null}

        <div className="admin-main flex-1 px-4 py-6 md:px-7 md:py-8">{children}</div>
      </div>
    </div>
  );
}
