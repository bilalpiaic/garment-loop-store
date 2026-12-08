import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  brandAlternateNames,
  brandAlsoKnownAs,
  brandDescription,
  brandDocumentTitle,
  LEGAL_BRAND,
} from "@/lib/brand";

describe("brand SEO helpers", () => {
  it("includes GarmentLoop and GLOOP spellings in alternateName set", () => {
    const names = brandAlternateNames("GLOOP");
    for (const required of [
      "GarmentLoop",
      "Garment Loop",
      "garment loop",
      "garmentloop",
      "GLOOP",
      "gloop",
    ]) {
      assert.ok(names.includes(required), `missing ${required}`);
    }
  });

  it("builds a dual brand document title when chrome is renamed", () => {
    assert.equal(
      brandDocumentTitle("GLOOP", "Circular wardrobe atelier"),
      "GLOOP · GarmentLoop — Circular wardrobe atelier",
    );
    assert.equal(
      brandDocumentTitle(LEGAL_BRAND, "Circular wardrobe atelier"),
      "GarmentLoop — Circular wardrobe atelier",
    );
  });

  it("keeps GarmentLoop in descriptions when chrome is GLOOP", () => {
    const description = brandDescription("GLOOP");
    assert.match(description, /GLOOP/);
    assert.match(description, /GarmentLoop/);
  });

  it("exposes a short also-known-as line for visible copy", () => {
    assert.equal(brandAlsoKnownAs("GLOOP"), "Also known as GarmentLoop");
    assert.equal(brandAlsoKnownAs(LEGAL_BRAND), "Also known as GLOOP");
  });
});
