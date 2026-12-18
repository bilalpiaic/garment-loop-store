import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  assertUploadStorageAvailable,
  readUploadFile,
  uploadStorageMaxBytes,
  writeUploadFile,
} from "./upload-storage";

describe("upload-storage", () => {
  const dirs: string[] = [];
  let prevDir: string | undefined;
  let prevMax: string | undefined;

  afterEach(() => {
    if (prevDir === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = prevDir;
    if (prevMax === undefined) delete process.env.UPLOAD_STORAGE_MAX_BYTES;
    else process.env.UPLOAD_STORAGE_MAX_BYTES = prevMax;
    for (const dir of dirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function useTempUploads(maxBytes?: number) {
    prevDir = process.env.UPLOAD_DIR;
    prevMax = process.env.UPLOAD_STORAGE_MAX_BYTES;
    const dir = mkdtempSync(join(tmpdir(), "gl-up-"));
    dirs.push(dir);
    process.env.UPLOAD_DIR = dir;
    if (maxBytes !== undefined) {
      process.env.UPLOAD_STORAGE_MAX_BYTES = String(maxBytes);
    } else {
      delete process.env.UPLOAD_STORAGE_MAX_BYTES;
    }
    return dir;
  }

  it("rejects path-traversal filenames", async () => {
    useTempUploads();
    await assert.rejects(() => writeUploadFile("../escape.jpg", Buffer.from([0xff, 0xd8, 0xff])), /Invalid/);
    await assert.rejects(() => readUploadFile("..%2Fescape.jpg"), /Invalid/);
  });

  it("enforces total storage cap", async () => {
    useTempUploads(100);
    assert.equal(uploadStorageMaxBytes(), 100);
    writeFileSync(join(process.env.UPLOAD_DIR!, "existing.jpg"), Buffer.alloc(80));
    const blocked = await assertUploadStorageAvailable(30);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.status, 507);
    const ok = await assertUploadStorageAvailable(10);
    assert.equal(ok.ok, true);
  });

  it("writes safe uuid filenames", async () => {
    useTempUploads();
    const url = await writeUploadFile("a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg", Buffer.from("hi"));
    assert.equal(url, "/uploads/a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg");
    const buf = await readUploadFile("a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg");
    assert.equal(buf.toString(), "hi");
  });
});
