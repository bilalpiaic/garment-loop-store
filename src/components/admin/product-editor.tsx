"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  COMMON_VARIANT_SIZES,
  parseSizeList,
  type Category,
  type Collection,
  type Product,
  type ProductImage,
  type ProductStatus,
  type ProductVariant,
} from "@/lib/catalog";
import { slugify } from "@/lib/slug";
import { ProductImageAttachments } from "@/components/admin/product-image-attachments";
import { cn } from "@/lib/utils";

function emptyVariant(productId: string): ProductVariant {
  return {
    id: `${productId}-${crypto.randomUUID().slice(0, 8)}`,
    sku: "",
    color: "Black",
    colorHex: "#111111",
    size: "M",
    pricePkr: 8900,
    stock: 10,
  };
}

function colorKey(color: string) {
  return color.trim() || "Untitled";
}

function colorImagesFromVariants(variants: ProductVariant[]) {
  const map: Record<string, ProductImage[]> = {};
  for (const variant of variants) {
    const key = colorKey(variant.color);
    if (!map[key] && variant.images?.length) {
      map[key] = variant.images.map((image) => ({
        src: image.src,
        alt: image.alt,
      }));
    }
  }
  return map;
}

function uniqueVariantColors(variants: ProductVariant[]) {
  const seen = new Map<string, string>();
  for (const variant of variants) {
    const color = colorKey(variant.color);
    if (!seen.has(color)) seen.set(color, variant.colorHex);
  }
  return [...seen.entries()].map(([color, hex]) => ({ color, hex }));
}

export function ProductEditor({
  product,
  categories,
  collections,
  isOwner = false,
}: {
  product?: Product;
  categories: Category[];
  collections: Collection[];
  isOwner?: boolean;
}) {
  const router = useRouter();
  const [productId] = useState(() => product?.id ?? `prd-${crypto.randomUUID().slice(0, 8)}`);
  const [title, setTitle] = useState(product?.title ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [subtitle, setSubtitle] = useState(product?.subtitle ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(product?.category ?? categories[0]?.slug ?? "");
  const [selectedCollections, setSelectedCollections] = useState<string[]>(product?.collections ?? []);
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "published");
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [isNew, setIsNew] = useState(Boolean(product?.isNew));
  const [featuresText, setFeaturesText] = useState((product?.features ?? []).join("\n"));
  const [specsText, setSpecsText] = useState(
    (product?.specs ?? []).map((spec) => `${spec.label}: ${spec.value}`).join("\n"),
  );
  const [images, setImages] = useState<ProductImage[]>(product?.images ?? []);
  const [variants, setVariants] = useState<ProductVariant[]>(
    product?.variants?.length ? product.variants : [emptyVariant(productId)],
  );
  const [colorImages, setColorImages] = useState<Record<string, ProductImage[]>>(() =>
    colorImagesFromVariants(product?.variants ?? []),
  );
  const [pending, setPending] = useState(false);
  const colourOptions = useMemo(() => uniqueVariantColors(variants), [variants]);
  const [bulkColor, setBulkColor] = useState(() => colourOptions[0]?.color ?? "Black");
  const [bulkHex, setBulkHex] = useState(() => colourOptions[0]?.hex ?? "#111111");
  const [bulkChipSizes, setBulkChipSizes] = useState<string[]>(["S", "M", "L", "XL"]);
  const [bulkExtraSizes, setBulkExtraSizes] = useState("");
  const [bulkPrice, setBulkPrice] = useState(8900);
  const [bulkStock, setBulkStock] = useState(10);

  function toggleBulkChip(size: string) {
    setBulkChipSizes((current) =>
      current.includes(size) ? current.filter((item) => item !== size) : [...current, size],
    );
  }

  function addSizesForColour() {
    const color = bulkColor.trim();
    if (!color) {
      toast.error("Enter a colour name before adding sizes.");
      return;
    }
    const sizes = [
      ...bulkChipSizes,
      ...parseSizeList(bulkExtraSizes),
    ].filter((size, index, all) => all.findIndex((item) => item.toUpperCase() === size.toUpperCase()) === index);
    if (sizes.length === 0) {
      toast.error("Pick or type at least one size (e.g. S, M, L, XL).");
      return;
    }
    const template =
      variants.find((variant) => colorKey(variant.color) === colorKey(color)) ??
      variants[0] ??
      emptyVariant(productId);
    const existing = new Set(
      variants
        .filter((variant) => colorKey(variant.color) === colorKey(color))
        .map((variant) => variant.size.trim().toUpperCase()),
    );
    const toAdd = sizes.filter((size) => !existing.has(size.toUpperCase()));
    if (toAdd.length === 0) {
      toast.message(`All selected sizes already exist for ${color}.`);
      return;
    }
    const price = Number.isFinite(bulkPrice) && bulkPrice > 0 ? bulkPrice : template.pricePkr;
    const stock = Number.isFinite(bulkStock) && bulkStock >= 0 ? bulkStock : template.stock;
    const hex = bulkHex.trim() || template.colorHex || "#111111";
    setVariants((current) => [
      ...current,
      ...toAdd.map((size) => ({
        id: `${productId}-${slugify(color)}-${slugify(size)}-${crypto.randomUUID().slice(0, 4)}`,
        sku: "",
        color,
        colorHex: hex,
        size,
        pricePkr: price,
        salePricePkr: template.salePricePkr,
        stock,
      })),
    ]);
    toast.success(
      toAdd.length === 1
        ? `Added size ${toAdd[0]} for ${color}.`
        : `Added ${toAdd.length} sizes for ${color}: ${toAdd.join(", ")}.`,
    );
    setBulkExtraSizes("");
  }

  const payload = useMemo<Product>(
    () => ({
      id: product?.id ?? (slug || slugify(title) || productId),
      slug: slug || slugify(title),
      title,
      subtitle,
      description,
      category,
      collections: selectedCollections,
      featured,
      isNew,
      status,
      features: featuresText.split("\n").map((line) => line.trim()).filter(Boolean),
      specs: specsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, ...rest] = line.split(":");
          return { label: (label ?? "").trim(), value: rest.join(":").trim() };
        }),
      images: images.map((image) => ({
        src: image.src.trim(),
        alt: image.alt.trim() || title,
      })),
      variants: variants.map((variant) => {
        const key = colorKey(variant.color);
        const size = variant.size.trim();
        const colourGallery = (colorImages[key] ?? [])
          .map((image) => ({
            src: image.src.trim(),
            alt: image.alt.trim() || `${title} · ${key}`,
          }))
          .filter((image) => image.src);
        return {
          ...variant,
          color: key === "Untitled" ? "" : key,
          size,
          id: variant.id || `${productId}-${slugify(key)}-${slugify(size || "size")}`,
          sku: variant.sku.trim() || `${productId}-${key}-${size || "SIZE"}`.toUpperCase(),
          images: colourGallery.length ? colourGallery : undefined,
        };
      }),
    }),
    [
      product?.id,
      slug,
      title,
      subtitle,
      description,
      category,
      selectedCollections,
      featured,
      isNew,
      status,
      featuresText,
      specsText,
      images,
      variants,
      colorImages,
      productId,
    ],
  );

  function updateVariantColor(index: number, nextColor: string) {
    setVariants((current) => {
      const previous = colorKey(current[index]?.color ?? "");
      const nextKey = colorKey(nextColor);
      const next = current.map((item, i) => (i === index ? { ...item, color: nextColor } : item));
      setColorImages((imagesByColor) => {
        if (previous === nextKey) return imagesByColor;
        const stillHasPrevious = next.some((item, i) => i !== index && colorKey(item.color) === previous);
        if (stillHasPrevious) return imagesByColor;
        const copy = { ...imagesByColor };
        if (copy[previous] && !copy[nextKey]) {
          copy[nextKey] = copy[previous];
        }
        delete copy[previous];
        return copy;
      });
      return next;
    });
  }

  async function save() {
    const blankColour = variants.findIndex((variant) => !variant.color.trim());
    if (blankColour >= 0) {
      toast.error(`Variants row ${blankColour + 1}: colour name can’t be empty.`);
      return;
    }
    const blankSize = variants.findIndex((variant) => !variant.size.trim());
    if (blankSize >= 0) {
      toast.error(`Variants row ${blankSize + 1}: size can’t be empty.`);
      return;
    }
    if (!images.length) {
      toast.error("Add at least one default product image before saving.");
      return;
    }
    if (!(slug || slugify(title)).trim()) {
      toast.error("Title or slug is required.");
      return;
    }
    setPending(true);
    try {
      const url = product ? `/api/admin/products/${product.id}` : "/api/admin/products";
      const response = await fetch(url, {
        method: product ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string; product?: Product };
      if (!response.ok) {
        toast.error(data.error ?? "Could not save product.");
        return;
      }
      toast.success("Product saved.");
      router.push("/admin/products");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Title">
          <Input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (!product) setSlug(slugify(event.target.value));
            }}
            className="h-10"
          />
        </Field>
        <Field label="Slug">
          <Input value={slug} onChange={(event) => setSlug(event.target.value)} className="h-10" />
        </Field>
        <Field label="Subtitle">
          <Input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} className="h-10" />
        </Field>
        <Field label="Category">
          <select
            className="h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categories.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Description">
        <Textarea rows={5} value={description} onChange={(event) => setDescription(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} />
          Featured
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isNew} onChange={(event) => setIsNew(event.target.checked)} />
          New arrival
        </label>
        <label className="flex items-center gap-2">
          Status
          <select
            className="h-9 rounded-md border px-2"
            value={status}
            onChange={(event) => setStatus(event.target.value as ProductStatus)}
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Collections</p>
        <div className="flex flex-wrap gap-3 text-sm">
          {collections.map((item) => (
            <label key={item.slug} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedCollections.includes(item.slug)}
                onChange={(event) => {
                  setSelectedCollections((current) =>
                    event.target.checked
                      ? [...current, item.slug]
                      : current.filter((slugValue) => slugValue !== item.slug),
                  );
                }}
              />
              {item.name}
            </label>
          ))}
        </div>
      </div>
      <Field label="Features (one per line)">
        <Textarea rows={4} value={featuresText} onChange={(event) => setFeaturesText(event.target.value)} />
      </Field>
      <Field label="Specifications (Label: value)">
        <Textarea rows={4} value={specsText} onChange={(event) => setSpecsText(event.target.value)} />
      </Field>
      <ProductImageAttachments
        images={images}
        onChange={setImages}
        productTitle={title}
        heading="Default images"
        hint="Used when a colour has no photos of its own. Upload JPG, JPEG, or PNG (or paste HTTPS URLs)."
      />
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium">Variants</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVariants((current) => [...current, emptyVariant(productId)])}
          >
            Add variant
          </Button>
        </div>
        <div className="mb-4 space-y-3 rounded-xl border p-4">
          <div>
            <p className="text-sm font-medium">Add multiple sizes</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick a colour, tap size chips (and/or type extras like <code>28, 30, 32</code>), then add all
              missing size rows at once.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_7rem_7rem_7rem]">
            <Field label="Colour">
              <div className="flex gap-2">
                <Input
                  list="bulk-colour-options"
                  value={bulkColor}
                  onChange={(event) => {
                    const next = event.target.value;
                    setBulkColor(next);
                    const match = colourOptions.find((item) => item.color === colorKey(next) || item.color === next);
                    if (match) setBulkHex(match.hex);
                  }}
                  className="h-10"
                  placeholder="Black"
                />
                <datalist id="bulk-colour-options">
                  {colourOptions.map((item) => (
                    <option key={item.color} value={item.color} />
                  ))}
                </datalist>
                <Input
                  value={bulkHex}
                  onChange={(event) => setBulkHex(event.target.value)}
                  className="h-10 w-[7.5rem]"
                  placeholder="#111111"
                  aria-label="Colour hex"
                />
              </div>
            </Field>
            <Field label="Price (PKR)">
              <Input
                type="number"
                value={bulkPrice}
                onChange={(event) => setBulkPrice(Number(event.target.value))}
                className="h-10"
              />
            </Field>
            <Field label="Stock each">
              <Input
                type="number"
                value={bulkStock}
                onChange={(event) => setBulkStock(Number(event.target.value))}
                className="h-10"
              />
            </Field>
            <div className="flex items-end">
              <Button type="button" className="h-10 w-full" onClick={addSizesForColour}>
                Add sizes
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Sizes</p>
            <div className="flex flex-wrap gap-2">
              {COMMON_VARIANT_SIZES.map((size) => {
                const selected = bulkChipSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => toggleBulkChip(size)}
                    className={cn(
                      "min-h-9 min-w-11 border px-3 text-sm",
                      selected
                        ? "border-foreground bg-foreground text-background"
                        : "border-border hover:border-foreground/40",
                    )}
                    aria-pressed={selected}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            <Input
              value={bulkExtraSizes}
              onChange={(event) => setBulkExtraSizes(event.target.value)}
              className="h-10"
              placeholder="Extra sizes: XXS, 3XL or 28, 30, 32"
            />
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Color</th>
                <th className="px-3 py-2">Hex</th>
                <th className="px-3 py-2">Size</th>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Sale</th>
                <th className="px-3 py-2">Stock</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {variants.map((variant, index) => (
                <tr key={variant.id} className="border-t">
                  <td className="px-2 py-2">
                    <Input
                      value={variant.color}
                      onChange={(event) => updateVariantColor(index, event.target.value)}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      value={variant.colorHex}
                      onChange={(event) =>
                        setVariants((current) =>
                          current.map((item, i) => (i === index ? { ...item, colorHex: event.target.value } : item)),
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      value={variant.size}
                      onChange={(event) =>
                        setVariants((current) =>
                          current.map((item, i) => (i === index ? { ...item, size: event.target.value } : item)),
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      value={variant.sku}
                      onChange={(event) =>
                        setVariants((current) =>
                          current.map((item, i) => (i === index ? { ...item, sku: event.target.value } : item)),
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      value={variant.pricePkr}
                      onChange={(event) =>
                        setVariants((current) =>
                          current.map((item, i) =>
                            i === index ? { ...item, pricePkr: Number(event.target.value) } : item,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      value={variant.salePricePkr ?? ""}
                      onChange={(event) =>
                        setVariants((current) =>
                          current.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  salePricePkr: event.target.value ? Number(event.target.value) : undefined,
                                }
                              : item,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Input
                      type="number"
                      value={variant.stock}
                      onChange={(event) =>
                        setVariants((current) =>
                          current.map((item, i) =>
                            i === index ? { ...item, stock: Number(event.target.value) } : item,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      className="text-xs text-destructive"
                      onClick={() => setVariants((current) => current.filter((_, i) => i !== index))}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="space-y-4">
        <div>
          <p className="text-sm font-medium">Images by colour</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add a new colour in Variants, then upload photos for that colour. On the product page, the
            gallery switches when a shopper selects the colour.
          </p>
        </div>
        {colourOptions.length === 0 ? (
          <p className="text-xs text-muted-foreground">Add at least one variant colour first.</p>
        ) : (
          colourOptions.map((item) => (
            <div key={item.color} className="rounded-xl border p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                <span
                  className="size-3.5 rounded-full border border-border/80"
                  style={{ backgroundColor: item.hex }}
                  aria-hidden
                />
                {item.color}
                {(colorImages[item.color]?.length ?? 0) === 0 ? (
                  <span className="text-xs font-normal text-amber-700">Needs photos (uses default until added)</span>
                ) : null}
              </div>
              <ProductImageAttachments
                images={colorImages[item.color] ?? []}
                onChange={(next) =>
                  setColorImages((current) => ({
                    ...current,
                    [item.color]: next,
                  }))
                }
                productTitle={`${title} · ${item.color}`}
                heading={`Photos · ${item.color}`}
                hint="JPG, JPEG, or PNG for this colour. Shoppers see these when they select it."
              />
            </div>
          ))
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="button" className="h-11 px-6" disabled={pending} onClick={save}>
          {pending ? "Saving…" : "Save product"}
        </Button>
        {product ? (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={pending}
              onClick={async () => {
                if (!window.confirm("Archive this product? It will be hidden from the storefront.")) return;
                setPending(true);
                try {
                  const response = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
                  const data = (await response.json()) as { error?: string };
                  if (!response.ok) {
                    toast.error(data.error ?? "Could not archive.");
                    return;
                  }
                  toast.success("Product archived.");
                  router.push("/admin/products");
                  router.refresh();
                } finally {
                  setPending(false);
                }
              }}
            >
              Archive product
            </Button>
            {isOwner ? (
              <Button
                type="button"
                variant="destructive"
                className="h-11"
                disabled={pending}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `Permanently delete “${product.title}”? This cannot be undone and removes it from MySQL.`,
                    )
                  ) {
                    return;
                  }
                  setPending(true);
                  try {
                    const response = await fetch(`/api/admin/products/${product.id}?hard=1`, {
                      method: "DELETE",
                    });
                    const data = (await response.json()) as { error?: string };
                    if (!response.ok) {
                      toast.error(data.error ?? "Could not delete.");
                      return;
                    }
                    toast.success("Product deleted permanently.");
                    router.push("/admin/products");
                    router.refresh();
                  } finally {
                    setPending(false);
                  }
                }}
              >
                Delete permanently
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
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
