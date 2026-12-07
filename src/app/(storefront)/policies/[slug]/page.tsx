import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentPageView } from "@/components/content-page-view";
import { resolveSiteName, withBrandName } from "@/lib/brand";
import { getContentPage, getSettings } from "@/lib/platform";
import { seedContentPages } from "@/lib/seed-demo";
import { pageMeta } from "@/lib/seo";

const ALLOWED = new Set(["privacy", "terms", "shipping"]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [page, settings] = await Promise.all([
    getContentPage(slug),
    getSettings(),
  ]);
  const resolved = page ?? seedContentPages().find((item) => item.slug === slug);
  const brandName = resolveSiteName(settings);
  return pageMeta({
    title: resolved?.title ?? "Policy",
    description: withBrandName(resolved?.excerpt ?? "GarmentLoop store policy.", brandName),
    path: `/policies/${slug}`,
    brandName,
  });
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ALLOWED.has(slug)) notFound();
  const [page, settings] = await Promise.all([getContentPage(slug), getSettings()]);
  const resolved = page ?? seedContentPages().find((item) => item.slug === slug);
  if (!resolved) notFound();
  const brandName = resolveSiteName(settings);
  return (
    <ContentPageView
      eyebrow="Policies"
      title={withBrandName(resolved.title, brandName)}
      body={withBrandName(resolved.body, brandName)}
    />
  );
}
