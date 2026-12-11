import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { imagesForColor, primaryListingImage, type Product } from "@/lib/catalog";

const base: Product = {
  id: "prd-1",
  slug: "loop-tee",
  title: "Loop Tee",
  subtitle: "Soft tee",
  description: "A soft everyday tee for layering.",
  features: [],
  specs: [],
  category: "essentials",
  collections: [],
  images: [{ src: "https://example.com/default.jpg", alt: "Default" }],
  variants: [
    {
      id: "v-black-m",
      sku: "TEE-BLK-M",
      color: "Black",
      colorHex: "#111111",
      size: "M",
      pricePkr: 4900,
      stock: 4,
      images: [{ src: "https://example.com/black.jpg", alt: "Black" }],
    },
    {
      id: "v-black-l",
      sku: "TEE-BLK-L",
      color: "Black",
      colorHex: "#111111",
      size: "L",
      pricePkr: 4900,
      stock: 2,
      images: [{ src: "https://example.com/black.jpg", alt: "Black" }],
    },
    {
      id: "v-cream-m",
      sku: "TEE-CRM-M",
      color: "Cream",
      colorHex: "#f5f0e6",
      size: "M",
      pricePkr: 4900,
      stock: 3,
    },
  ],
};

describe("color variant images", () => {
  it("returns colour-specific gallery when present", () => {
    const images = imagesForColor(base, "Black");
    assert.equal(images[0]?.src, "https://example.com/black.jpg");
  });

  it("falls back to product images when colour has none", () => {
    const images = imagesForColor(base, "Cream");
    assert.equal(images[0]?.src, "https://example.com/default.jpg");
  });

  it("prefers first colour gallery for listing thumbnail", () => {
    assert.equal(primaryListingImage(base)?.src, "https://example.com/black.jpg");
  });
});
