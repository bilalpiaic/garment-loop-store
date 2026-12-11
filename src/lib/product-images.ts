/** Allowed MIME types for catalog / review image uploads. */
export const PRODUCT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg", // non-standard but reported by some clients
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

export const MAX_PRODUCT_IMAGE_BYTES = 4.5 * 1024 * 1024;

export const PRODUCT_IMAGE_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.gif,.avif,image/jpeg,image/jpg,image/png,image/webp,image/gif,image/avif";

export const PRODUCT_IMAGE_FORMAT_HINT = "JPG, JPEG, PNG, WebP, GIF, or AVIF · up to 4.5 MB each";

const LOCAL_UPLOAD_PATH = /^\/uploads\/[A-Za-z0-9._-]+$/;

export function extensionForImageType(type: string) {
  switch (type.toLowerCase()) {
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    case "image/avif":
      return "avif";
    default:
      return null;
  }
}

export function extensionFromFilename(name: string) {
  const match = /\.([A-Za-z0-9]+)$/.exec(name.trim());
  if (!match) return null;
  const ext = match[1]!.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "jpg";
  if (ext === "png" || ext === "webp" || ext === "gif" || ext === "avif") return ext;
  return null;
}

/** Sniff image kind from magic bytes (preferred over client MIME). */
export function detectImageKind(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") {
      return { mime: "image/gif", ext: "gif" };
    }
  }
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii");
    if (brand.startsWith("avif") || brand.startsWith("avis")) {
      return { mime: "image/avif", ext: "avif" };
    }
  }
  return null;
}

export function resolveUploadImage(file: { type: string; name: string }, buffer: Buffer) {
  const sniffed = detectImageKind(buffer);
  if (sniffed) {
    return sniffed;
  }
  const type = (file.type || "").toLowerCase();
  if (PRODUCT_IMAGE_TYPES.has(type)) {
    const ext = extensionForImageType(type);
    if (ext) return { mime: type === "image/jpg" ? "image/jpeg" : type, ext };
  }
  const fromName = extensionFromFilename(file.name);
  if (fromName === "jpg") return { mime: "image/jpeg", ext: "jpg" };
  if (fromName === "png") return { mime: "image/png", ext: "png" };
  if (fromName === "webp") return { mime: "image/webp", ext: "webp" };
  if (fromName === "gif") return { mime: "image/gif", ext: "gif" };
  if (fromName === "avif") return { mime: "image/avif", ext: "avif" };
  return null;
}

export function isProductImageSrc(src: string) {
  const value = src.trim();
  if (LOCAL_UPLOAD_PATH.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function isLocalUploadSrc(src: string) {
  return LOCAL_UPLOAD_PATH.test(src.trim());
}

export function isSafeUploadFilename(name: string) {
  return /^[A-Za-z0-9._-]+$/.test(name) && name.includes(".");
}
