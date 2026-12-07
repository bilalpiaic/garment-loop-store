import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "gl1";

function encryptionKey() {
  const material =
    process.env.TOTP_ENCRYPTION_KEY ||
    process.env.AUTH_SECRET ||
    process.env.ADMIN_PASSWORD ||
    "garmentloop-local-totp-key";
  return createHash("sha256").update(`garmentloop-totp-v1:${material}`).digest();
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
