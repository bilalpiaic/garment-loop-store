import { ContentPageView } from "@/components/content-page-view";
import { resolveSiteName, withBrandName } from "@/lib/brand";
import { getContentPage, getSettings } from "@/lib/platform";
import { seedContentPages } from "@/lib/seed-demo";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
  title: "Sustainability",
  description: "Circular wardrobe principles at GarmentLoop.",
  path: "/sustainability",
});

export default async function SustainabilityPage() {
  const [page, settings] = await Promise.all([getContentPage("sustainability"), getSettings()]);
  const resolved = page ?? seedContentPages().find((item) => item.slug === "sustainability")!;
  const brandName = resolveSiteName(settings);
  return (
    <ContentPageView
      eyebrow="Circular atelier"
      title={withBrandName(resolved.title, brandName)}
      body={withBrandName(resolved.body, brandName)}
    />
  );
}
