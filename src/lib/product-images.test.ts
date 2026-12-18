import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  detectImageKind,
  extensionForImageType,
  extensionFromFilename,
  isLocalUploadSrc,
  isProductImageSrc,
  isSafeUploadFilename,
  PRODUCT_IMAGE_TYPES,
  resolveUploadImage,
} from "@/lib/product-images";

describe("product-images", () => {
  it("allows jpeg/jpg/png MIME types", () => {
    assert.equal(PRODUCT_IMAGE_TYPES.has("image/jpeg"), true);
    assert.equal(PRODUCT_IMAGE_TYPES.has("image/jpg"), true);
    assert.equal(PRODUCT_IMAGE_TYPES.has("image/png"), true);
    assert.equal(extensionForImageType("image/jpeg"), "jpg");
    assert.equal(extensionForImageType("image/jpg"), "jpg");
    assert.equal(extensionForImageType("image/png"), "png");
  });

  it("maps .jpg/.jpeg/.png filenames", () => {
    assert.equal(extensionFromFilename("look.JPG"), "jpg");
    assert.equal(extensionFromFilename("look.jpeg"), "jpg");
    assert.equal(extensionFromFilename("look.png"), "png");
  });

  it("sniffs JPEG and PNG magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    assert.deepEqual(detectImageKind(jpeg), { mime: "image/jpeg", ext: "jpg" });
    assert.deepEqual(detectImageKind(png), { mime: "image/png", ext: "png" });
  });

  it("resolves only via magic bytes — never client MIME or extension fallback", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xdb]);
    assert.deepEqual(resolveUploadImage({ type: "image/jpg", name: "a.jpg" }, jpeg), {
      mime: "image/jpeg",
      ext: "jpg",
    });
    const fake = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    assert.equal(resolveUploadImage({ type: "image/jpg", name: "a.jpg" }, fake), null);
    assert.equal(resolveUploadImage({ type: "image/png", name: "evil.png" }, fake), null);
  });

  it("accepts local upload paths and https URLs", () => {
    assert.equal(isProductImageSrc("/uploads/abc-123.jpg"), true);
    assert.equal(isProductImageSrc("/uploads/abc-123.jpeg"), true);
    assert.equal(isProductImageSrc("/uploads/abc-123.png"), true);
    assert.equal(isLocalUploadSrc("/uploads/abc-123.png"), true);
    assert.equal(isProductImageSrc("https://images.unsplash.com/photo.jpg"), true);
    assert.equal(isProductImageSrc("/etc/passwd"), false);
    assert.equal(isSafeUploadFilename("abc.jpg"), true);
    assert.equal(isSafeUploadFilename("../x.jpg"), false);
  });
});
