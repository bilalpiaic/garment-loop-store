import type { StoreSettings } from "@/lib/identity";
import { site } from "@/lib/site";

/** Resolve the owner-edited storefront name (Navbar & Footer / Settings). */
export function resolveSiteName(
  settings?: Pick<StoreSettings, "storeName" | "chrome"> | null,
): string {
  const fromChrome = settings?.chrome?.siteName?.trim();
  const fromStore = settings?.storeName?.trim();
  return fromChrome || fromStore || site.name;
}

/** Swap the default seed brand for the live chrome site name in copy. */
export function withBrandName(text: string, brandName: string): string {
  if (!brandName || brandName === "GarmentLoop") return text;
  return text.replaceAll("GarmentLoop", brandName);
}

export function brandTagline(settings?: Pick<StoreSettings, "chrome"> | null): string {
  return settings?.chrome?.tagline?.trim() || "Circular wardrobe atelier";
}

export function brandDescription(brandName: string): string {
  const base = withBrandName(site.description, brandName);
  // Keep the legal/seed brand discoverable when the owner renames chrome (e.g. GLOOP).
  if (brandName && brandName !== "GarmentLoop" && !base.includes("GarmentLoop")) {
    return `${base} Also known as GarmentLoop.`;
  }
  return base;
}

/** Brand aliases for JSON-LD + meta keywords (garmentloop / GLOOP / gloop / loop). */
export function brandAlternateNames(brandName: string): string[] {
  const names = new Set<string>(["GarmentLoop", "GLOOP", "gloop", "Loop", "loop"]);
  const trimmed = brandName?.trim();
  if (trimmed) names.add(trimmed);
  return [...names];
}

export function brandKeywords(brandName: string): string[] {
  return [
    ...brandAlternateNames(brandName),
    "circular fashion",
    "Pakistan fashion",
    "wardrobe atelier",
  ];
}
