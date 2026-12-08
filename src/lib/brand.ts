import type { StoreSettings } from "@/lib/identity";
import { site } from "@/lib/site";

/** Canonical seed / legal brand (domain garmentloop.com). */
export const LEGAL_BRAND = "GarmentLoop" as const;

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
  if (!brandName || brandName === LEGAL_BRAND) return text;
  return text.replaceAll(LEGAL_BRAND, brandName);
}

export function brandTagline(settings?: Pick<StoreSettings, "chrome"> | null): string {
  return settings?.chrome?.tagline?.trim() || "Circular wardrobe atelier";
}

/**
 * Home / root document title that keeps GarmentLoop discoverable when chrome
 * is renamed (e.g. GLOOP).
 */
export function brandDocumentTitle(brandName: string, tagline: string): string {
  const name = brandName?.trim() || LEGAL_BRAND;
  if (name === LEGAL_BRAND) return `${LEGAL_BRAND} — ${tagline}`;
  return `${name} · ${LEGAL_BRAND} — ${tagline}`;
}

export function brandDescription(brandName: string): string {
  const name = brandName?.trim() || LEGAL_BRAND;
  const base = withBrandName(site.description, name);
  // Keep the legal/seed brand discoverable when the owner renames chrome (e.g. GLOOP).
  if (name !== LEGAL_BRAND && !base.includes(LEGAL_BRAND)) {
    return `${base} Also known as GarmentLoop (garment loop / garmentloop).`;
  }
  if (name === LEGAL_BRAND && !/\bGLOOP\b/i.test(base)) {
    return `${base} Also known as GLOOP.`;
  }
  return base;
}

/**
 * Brand aliases for JSON-LD + meta keywords.
 * Covers GarmentLoop, GLOOP, spaced/compact spellings, and close variants.
 */
export function brandAlternateNames(brandName: string): string[] {
  const names = new Set<string>([
    LEGAL_BRAND,
    "Garment Loop",
    "garment loop",
    "garmentloop",
    "GLOOP",
    "gloop",
    "Gloop",
    "Loop",
    "loop",
  ]);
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
    "garmentloop.com",
  ];
}

/** One short visible line linking chrome name ↔ GarmentLoop (non-spammy). */
export function brandAlsoKnownAs(brandName: string): string | null {
  const name = brandName?.trim() || LEGAL_BRAND;
  if (name === LEGAL_BRAND) return "Also known as GLOOP";
  return `Also known as GarmentLoop`;
}
