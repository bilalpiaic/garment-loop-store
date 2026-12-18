import { revalidateTag, unstable_cache } from "next/cache";

/** Cross-request cache tags for public storefront reads only (never sessions/cart/admin). */
export const STOREFRONT_CACHE_TAGS = {
  catalog: "storefront:catalog",
  settings: "storefront:settings",
  content: "storefront:content",
} as const;

export type StorefrontCacheTag =
  (typeof STOREFRONT_CACHE_TAGS)[keyof typeof STOREFRONT_CACHE_TAGS];

/** Safety-net TTL so a missed invalidation still refreshes within a minute. */
export const STOREFRONT_CACHE_REVALIDATE_SECONDS = 60;

function isMissingNextCacheStore(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("static generation store missing") ||
    message.includes("incrementalCache missing")
  );
}

/**
 * Immediate invalidation after admin/catalog mutations.
 * No-ops outside a Next.js request (unit tests / scripts).
 */
export function revalidateStorefrontTag(tag: StorefrontCacheTag) {
  try {
    revalidateTag(tag, { expire: 0 });
  } catch (error) {
    if (isMissingNextCacheStore(error)) return;
    console.error("[storefront-cache] revalidateTag failed", tag, error);
  }
}

export function invalidateStorefrontCatalog() {
  revalidateStorefrontTag(STOREFRONT_CACHE_TAGS.catalog);
}

export function invalidateStorefrontSettings() {
  revalidateStorefrontTag(STOREFRONT_CACHE_TAGS.settings);
}

export function invalidateStorefrontContent() {
  revalidateStorefrontTag(STOREFRONT_CACHE_TAGS.content);
}

/**
 * Wrap a public storefront loader in unstable_cache.
 * Falls back to a direct call when Next's incremental cache is unavailable (tests).
 */
export function cachedStorefrontRead<TArgs extends unknown[], TResult>(
  loader: (...args: TArgs) => Promise<TResult>,
  keyParts: string[],
  tag: StorefrontCacheTag,
): (...args: TArgs) => Promise<TResult> {
  const cached = unstable_cache(loader, keyParts, {
    tags: [tag],
    revalidate: STOREFRONT_CACHE_REVALIDATE_SECONDS,
  });

  return async (...args: TArgs) => {
    try {
      return await cached(...args);
    } catch (error) {
      if (isMissingNextCacheStore(error)) {
        return loader(...args);
      }
      throw error;
    }
  };
}
