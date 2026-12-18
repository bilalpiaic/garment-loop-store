import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_MS = 5 * 60 * 1000;
const PREFIX = "glu1";

/** Signing material: AUTH_SECRET, else TOTP_ENCRYPTION_KEY; local-only fallback. */
function uploadTokenSecret(): string {
  const auth = process.env.AUTH_SECRET?.trim();
  if (auth) return auth;
  const totp = process.env.TOTP_ENCRYPTION_KEY?.trim();
  if (totp) return totp;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET or TOTP_ENCRYPTION_KEY must be set to issue upload tokens.");
  }
  return process.env.ADMIN_PASSWORD?.trim() || "garmentloop-local-upload-token";
}

function sign(payload: string) {
  return createHmac("sha256", uploadTokenSecret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Short-lived signed token authorizing one public image upload. */
export function issueUploadToken(now = Date.now()) {
  const exp = now + TOKEN_TTL_MS;
  const nonce = randomBytes(16).toString("base64url");
  const body = `${exp}.${nonce}`;
  const sig = sign(body);
  return {
    token: `${PREFIX}.${body}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    expiresInSec: Math.floor(TOKEN_TTL_MS / 1000),
  };
}

export function verifyUploadToken(token: string, now = Date.now()): { ok: true } | { ok: false; error: string } {
  const parts = token.trim().split(".");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    return { ok: false, error: "Invalid upload token." };
  }
  const [, expRaw, nonce, sig] = parts;
  if (!expRaw || !nonce || !sig) {
    return { ok: false, error: "Invalid upload token." };
  }
  const exp = Number(expRaw);
  if (!Number.isFinite(exp)) {
    return { ok: false, error: "Invalid upload token." };
  }
  if (now > exp) {
    return { ok: false, error: "Upload token expired. Request a new one." };
  }
  const body = `${expRaw}.${nonce}`;
  const expected = sign(body);
  if (!safeEqual(expected, sig)) {
    return { ok: false, error: "Invalid upload token." };
  }
  return { ok: true };
}

export function uploadTokenTtlMs() {
  return TOKEN_TTL_MS;
}
