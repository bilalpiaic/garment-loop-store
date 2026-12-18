import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  STOREFRONT_CACHE_REVALIDATE_SECONDS,
  STOREFRONT_CACHE_TAGS,
  cachedStorefrontRead,
  invalidateStorefrontCatalog,
  invalidateStorefrontContent,
  invalidateStorefrontSettings,
  revalidateStorefrontTag,
} from "./storefront-cache";

describe("storefront-cache", () => {
  it("exposes stable public tags and a short safety-net TTL", () => {
    assert.equal(STOREFRONT_CACHE_TAGS.catalog, "storefront:catalog");
    assert.equal(STOREFRONT_CACHE_TAGS.settings, "storefront:settings");
    assert.equal(STOREFRONT_CACHE_TAGS.content, "storefront:content");
    assert.ok(STOREFRONT_CACHE_REVALIDATE_SECONDS >= 30);
    assert.ok(STOREFRONT_CACHE_REVALIDATE_SECONDS <= 300);
  });

  it("does not throw when revalidating outside a Next request", () => {
    assert.doesNotThrow(() => revalidateStorefrontTag(STOREFRONT_CACHE_TAGS.catalog));
    assert.doesNotThrow(() => invalidateStorefrontCatalog());
    assert.doesNotThrow(() => invalidateStorefrontSettings());
    assert.doesNotThrow(() => invalidateStorefrontContent());
  });

  it("falls back to the loader when incremental cache is unavailable", async () => {
    let calls = 0;
    const read = cachedStorefrontRead(
      async (value: number) => {
        calls += 1;
        return value * 2;
      },
      ["storefront-cache-test"],
      STOREFRONT_CACHE_TAGS.catalog,
    );

    assert.equal(await read(21), 42);
    assert.equal(await read(3), 6);
    assert.equal(calls, 2);
  });
});
