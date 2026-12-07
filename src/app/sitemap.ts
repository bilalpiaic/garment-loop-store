import type { MetadataRoute } from "next";
import { getPublishedCatalog, listContentPages } from "@/lib/platform";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [catalog, pages] = await Promise.all([getPublishedCatalog(), listContentPages()]);

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/shop"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/search"), lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    { url: absoluteUrl("/faq"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/contact"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    {
      url: absoluteUrl("/sustainability"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    { url: absoluteUrl("/circular"), lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    {
      url: absoluteUrl("/circular/take-back"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/circular/repair"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/circular/subscribe"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  for (const product of catalog.products) {
    if (product.status && product.status !== "published") continue;
    entries.push({
      url: absoluteUrl(`/product/${product.slug}`),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  for (const category of catalog.categories) {
    entries.push({
      url: absoluteUrl(`/category/${category.slug}`),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const collection of catalog.collections) {
    entries.push({
      url: absoluteUrl(`/collection/${collection.slug}`),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  const reserved = new Set([
    "faq",
    "contact",
    "sustainability",
    "shop",
    "search",
    "circular",
  ]);
  for (const page of pages) {
    if (reserved.has(page.slug)) continue;
    entries.push({
      url: absoluteUrl(`/policies/${page.slug}`),
      lastModified: page.updatedAt ? new Date(page.updatedAt) : undefined,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }

  return entries;
}
