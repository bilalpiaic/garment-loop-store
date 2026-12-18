import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isSafeUploadFilename } from "@/lib/product-images";

/** Default total upload storage budget (~500 MB). Override with UPLOAD_STORAGE_MAX_BYTES. */
export const DEFAULT_UPLOAD_STORAGE_MAX_BYTES = 500 * 1024 * 1024;

/**
 * Persist uploads under `.data/uploads` so cPanel cutovers that keep `.data`
 * do not wipe product/category images. Served by `/uploads/[name]`.
 */
export function uploadsDir() {
  const override = process.env.UPLOAD_DIR?.trim();
  if (override) return override;
  return join(process.cwd(), ".data", "uploads");
}

export function uploadStorageMaxBytes() {
  const raw = process.env.UPLOAD_STORAGE_MAX_BYTES?.trim();
  if (!raw) return DEFAULT_UPLOAD_STORAGE_MAX_BYTES;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return DEFAULT_UPLOAD_STORAGE_MAX_BYTES;
  return n;
}

export async function ensureUploadsDir() {
  const dir = uploadsDir();
  await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  return dir;
}

function assertSafeUploadTarget(dir: string, filename: string) {
  if (!isSafeUploadFilename(filename)) {
    throw new Error("Invalid upload filename.");
  }
  const root = resolve(dir);
  const target = resolve(root, filename);
  const relative = target.slice(root.length);
  // Must stay a direct child of the uploads root (no `..` traversal).
  if (!relative.startsWith("/") && relative !== "") {
    throw new Error("Invalid upload path.");
  }
  if (relative.includes("..") || target === root) {
    throw new Error("Invalid upload path.");
  }
  if (!target.startsWith(root + "/") && target !== root) {
    throw new Error("Invalid upload path.");
  }
  return target;
}

export async function totalUploadBytes() {
  const dir = await ensureUploadsDir();
  let total = 0;
  try {
    const names = await readdir(/*turbopackIgnore: true*/ dir);
    for (const name of names) {
      if (!isSafeUploadFilename(name)) continue;
      try {
        const info = await stat(join(/*turbopackIgnore: true*/ dir, name));
        if (info.isFile()) total += info.size;
      } catch {
        /* skip unreadable entries */
      }
    }
  } catch {
    return 0;
  }
  return total;
}

export async function assertUploadStorageAvailable(incomingBytes: number): Promise<
  { ok: true } | { ok: false; error: string; status: number }
> {
  const max = uploadStorageMaxBytes();
  const used = await totalUploadBytes();
  if (used + incomingBytes > max) {
    return {
      ok: false,
      status: 507,
      error: "Upload storage is full. Try again later or contact the store.",
    };
  }
  return { ok: true };
}

export async function writeUploadFile(filename: string, buffer: Buffer) {
  const dir = await ensureUploadsDir();
  const target = assertSafeUploadTarget(dir, filename);
  const space = await assertUploadStorageAvailable(buffer.length);
  if (!space.ok) {
    const err = new Error(space.error) as Error & { status: number };
    err.status = space.status;
    throw err;
  }
  await writeFile(/*turbopackIgnore: true*/ target, buffer);
  return `/uploads/${filename}`;
}

export async function readUploadFile(filename: string) {
  const dir = uploadsDir();
  const target = assertSafeUploadTarget(dir, filename);
  return readFile(/*turbopackIgnore: true*/ target);
}
