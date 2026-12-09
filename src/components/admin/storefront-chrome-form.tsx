"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StorefrontChrome, StorefrontFooterColumn, StorefrontLink } from "@/lib/identity";

type CategoryOption = { slug: string; name: string };

export function StorefrontChromeForm({
  chrome,
  categories,
}: {
  chrome: StorefrontChrome;
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState<StorefrontChrome>(chrome);

  function updateLink(
    list: StorefrontLink[],
    index: number,
    patch: Partial<StorefrontLink>,
  ): StorefrontLink[] {
    return list.map((item, i) => (i === index ? { ...item, ...patch } : item));
  }

  function updateColumn(
    index: number,
    patch: Partial<StorefrontFooterColumn>,
  ): StorefrontFooterColumn[] {
    return draft.footerColumns.map((column, i) =>
      i === index ? { ...column, ...patch } : column,
    );
  }

  async function onSave() {
    setPending(true);
    try {
      const cleaned: StorefrontChrome = {
        ...draft,
        siteName: draft.siteName.trim(),
        tagline: draft.tagline.trim(),
        announcement: draft.announcement.trim(),
        navbarLinks: draft.navbarLinks
          .map((link) => ({ label: link.label.trim(), href: link.href.trim() }))
          .filter((link) => link.label && link.href),
        navbarCategorySlugs: draft.navbarCategorySlugs.filter(Boolean),
        footerBlurb: draft.footerBlurb.trim(),
        footerEmail: draft.footerEmail.trim(),
        footerPhone: draft.footerPhone.trim(),
        footerWhatsapp: draft.footerWhatsapp.trim(),
        footerBottomNote: draft.footerBottomNote.trim(),
        footerColumns: draft.footerColumns
          .map((column) => ({
            title: column.title.trim(),
            links: column.links
              .map((link) => ({ label: link.label.trim(), href: link.href.trim() }))
              .filter((link) => link.label && link.href),
          }))
          .filter((column) => column.title),
      };
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chrome: cleaned }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Could not save navbar & footer.");
        return;
      }
      toast.success("Navbar & footer saved.");
      setDraft(cleaned);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="admin-card space-y-4 p-5">
        <div>
          <h2 className="font-serif text-2xl">Navbar</h2>
          <p className="text-sm text-muted-foreground">
            Site name, announcement strip, primary links, and which categories appear in the menu.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Site name">
            <Input
              value={draft.siteName}
              onChange={(event) => setDraft({ ...draft, siteName: event.target.value })}
              className="h-10"
            />
          </Field>
          <Field label="Tagline (mobile menu)">
            <Input
              value={draft.tagline}
              onChange={(event) => setDraft({ ...draft, tagline: event.target.value })}
              className="h-10"
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Announcement bar">
              <Input
                value={draft.announcement}
                onChange={(event) => setDraft({ ...draft, announcement: event.target.value })}
                className="h-10"
                placeholder="Winter collection now live…"
              />
            </Field>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label>Primary nav links</Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft({
                  ...draft,
                  navbarLinks: [...draft.navbarLinks, { label: "New link", href: "/" }],
                })
              }
            >
              Add link
            </Button>
          </div>
          <div className="space-y-2">
            {draft.navbarLinks.map((link, index) => (
              <div key={`nav-${index}`} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                <Input
                  value={link.label}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      navbarLinks: updateLink(draft.navbarLinks, index, {
                        label: event.target.value,
                      }),
                    })
                  }
                  className="h-9"
                  placeholder="Label"
                />
                <Input
                  value={link.href}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      navbarLinks: updateLink(draft.navbarLinks, index, {
                        href: event.target.value,
                      }),
                    })
                  }
                  className="h-9"
                  placeholder="/shop"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      navbarLinks: draft.navbarLinks.filter((_, i) => i !== index),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Categories in navbar</Label>
          <p className="text-xs text-muted-foreground">
            Leave all unchecked to show every category. Checked items appear in the selected order.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => {
              const checked = draft.navbarCategorySlugs.includes(category.slug);
              return (
                <label
                  key={category.slug}
                  className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      setDraft({
                        ...draft,
                        navbarCategorySlugs: event.target.checked
                          ? [...draft.navbarCategorySlugs, category.slug]
                          : draft.navbarCategorySlugs.filter((slug) => slug !== category.slug),
                      });
                    }}
                  />
                  <span>{category.name}</span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    {category.slug}
                  </span>
                </label>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.showCollectionsInNav}
              onChange={(event) =>
                setDraft({ ...draft, showCollectionsInNav: event.target.checked })
              }
            />
            Also list collections under Categories
          </label>
        </div>
      </section>

      <section className="admin-card space-y-4 p-5">
        <div>
          <h2 className="font-serif text-2xl">Footer</h2>
          <p className="text-sm text-muted-foreground">
            Brand blurb, contact email, and link columns. Categories can auto-list in Shop.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <Field label="Footer blurb">
              <Textarea
                rows={3}
                value={draft.footerBlurb}
                onChange={(event) => setDraft({ ...draft, footerBlurb: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Footer email">
            <Input
              type="email"
              value={draft.footerEmail}
              onChange={(event) => setDraft({ ...draft, footerEmail: event.target.value })}
              className="h-10"
            />
          </Field>
          <Field label="Footer phone">
            <Input
              value={draft.footerPhone}
              onChange={(event) => setDraft({ ...draft, footerPhone: event.target.value })}
              className="h-10"
            />
          </Field>
          <Field label="WhatsApp (country code + digits)">
            <Input
              value={draft.footerWhatsapp}
              onChange={(event) => setDraft({ ...draft, footerWhatsapp: event.target.value })}
              className="h-10"
              placeholder="923001234567"
              inputMode="numeric"
              autoComplete="tel"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Footer link + owner order-notify target (free wa.me). Synced with Settings → WhatsApp.
              Empty hides owner WhatsApp CTAs (env WHATSAPP_OWNER_PHONE still works as fallback).
            </p>
          </Field>
          <Field label="Bottom copyright note">
            <Input
              value={draft.footerBottomNote}
              onChange={(event) => setDraft({ ...draft, footerBottomNote: event.target.value })}
              className="h-10"
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.footerShowCategories}
            onChange={(event) =>
              setDraft({ ...draft, footerShowCategories: event.target.checked })
            }
          />
          Show catalog categories in the Shop footer column
        </label>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <Label>Footer link columns</Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft({
                  ...draft,
                  footerColumns: [
                    ...draft.footerColumns,
                    { title: "Links", links: [{ label: "New link", href: "/" }] },
                  ],
                })
              }
            >
              Add column
            </Button>
          </div>
          {draft.footerColumns.map((column, columnIndex) => (
            <div key={`col-${columnIndex}`} className="space-y-2 rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={column.title}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      footerColumns: updateColumn(columnIndex, { title: event.target.value }),
                    })
                  }
                  className="h-9 max-w-xs"
                  placeholder="Column title"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      footerColumns: draft.footerColumns.filter((_, i) => i !== columnIndex),
                    })
                  }
                >
                  Remove column
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      footerColumns: updateColumn(columnIndex, {
                        links: [...column.links, { label: "New link", href: "/" }],
                      }),
                    })
                  }
                >
                  Add link
                </Button>
              </div>
              {column.links.map((link, linkIndex) => (
                <div key={`col-${columnIndex}-link-${linkIndex}`} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                  <Input
                    value={link.label}
                    onChange={(event) => {
                      const links = column.links.map((item, i) =>
                        i === linkIndex ? { ...item, label: event.target.value } : item,
                      );
                      setDraft({
                        ...draft,
                        footerColumns: updateColumn(columnIndex, { links }),
                      });
                    }}
                    className="h-9"
                    placeholder="Label"
                  />
                  <Input
                    value={link.href}
                    onChange={(event) => {
                      const links = column.links.map((item, i) =>
                        i === linkIndex ? { ...item, href: event.target.value } : item,
                      );
                      setDraft({
                        ...draft,
                        footerColumns: updateColumn(columnIndex, { links }),
                      });
                    }}
                    className="h-9"
                    placeholder="/contact"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const links = column.links.filter((_, i) => i !== linkIndex);
                      setDraft({
                        ...draft,
                        footerColumns: updateColumn(columnIndex, { links }),
                      });
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <Button type="button" disabled={pending} onClick={onSave}>
        {pending ? "Saving…" : "Save navbar & footer"}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
