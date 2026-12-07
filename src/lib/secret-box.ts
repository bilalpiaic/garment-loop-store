import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "gl1";
const LOCAL_DEV_FALLBACK = "garmentloop-local-totp-key";

/** Preferred production seal material: TOTP_ENCRYPTION_KEY, else AUTH_SECRET. */
export function totpSealKeyConfigured() {
  return Boolean(
    process.env.TOTP_ENCRYPTION_KEY?.trim() || process.env.AUTH_SECRET?.trim(),
  );
}

function keyMaterial(): string {
  const totp = process.env.TOTP_ENCRYPTION_KEY?.trim();
  if (totp) return totp;
  const auth = process.env.AUTH_SECRET?.trim();
  if (auth) return auth;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "TOTP_ENCRYPTION_KEY or AUTH_SECRET must be set in production to seal MFA secrets.",
    );
  }

  // Local / test DX only — never accepted as production seal material.
  return process.env.ADMIN_PASSWORD?.trim() || LOCAL_DEV_FALLBACK;
}

function encryptionKey() {
  return createHash("sha256").update(`garmentloop-totp-v1:${keyMaterial()}`).digest();
}

/** AES-256-GCM encrypt. Returns `gl1.<iv>.<tag>.<ciphertext>` (hex). */
export function sealSecret(plaintext: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("hex"), tag.toString("hex"), encrypted.toString("hex")].join(".");
}

/** Decrypt a value from {@link sealSecret}. Also accepts legacy plaintext for migration. */
export function openSecret(stored: string) {
  if (!stored.startsWith(`${PREFIX}.`)) {
    return stored;
  }
  const [, ivHex, tagHex, dataHex] = stored.split(".");
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error("Invalid sealed secret.");
  }
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
