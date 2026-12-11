import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Persist uploads under `.data/uploads` so cPanel cutovers that keep `.data`
 * do not wipe product/category images. Served by `/uploads/[name]`.
 */
export function uploadsDir() {
  const override = process.env.UPLOAD_DIR?.trim();
  if (override) return override;
  return join(process.cwd(), ".data", "uploads");
}

export async function ensureUploadsDir() {
  const dir = uploadsDir();
  await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  return dir;
}

export async function writeUploadFile(filename: string, buffer: Buffer) {
  const dir = await ensureUploadsDir();
  const target = join(dir, filename);
  await writeFile(/*turbopackIgnore: true*/ target, buffer);
  return `/uploads/${filename}`;
}

export async function readUploadFile(filename: string) {
  const dir = uploadsDir();
  return readFile(/*turbopackIgnore: true*/ join(dir, filename));
}
