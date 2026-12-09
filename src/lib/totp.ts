import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { sha256 } from "@/lib/password";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Strip spaces/hyphens and uppercase — authenticator apps often display grouped secrets. */
export function normalizeTotpSecret(secret: string) {
  return secret.replace(/=+$/g, "").toUpperCase().replace(/[^A-Z2-7]/g, "");
}

export function generateTotpSecret(bytes = 20) {
  return toBase32(randomBytes(bytes));
}

/**
 * Build a Key URI (otpauth://). Uses RFC 3986 percent-encoding — not
 * URLSearchParams — so spaces become %20 instead of +, which some authenticator
 * apps mis-parse when importing the URI.
 */
export function buildOtpAuthUri(params: {
  secret: string;
  email: string;
  issuer?: string;
}) {
  const issuer = (params.issuer ?? "GarmentLoop").trim() || "GarmentLoop";
  const secret = normalizeTotpSecret(params.secret);
  const label = encodeURIComponent(`${issuer}:${params.email.trim()}`);
  const query = [
    `secret=${encodeURIComponent(secret)}`,
    `issuer=${encodeURIComponent(issuer)}`,
    "algorithm=SHA1",
    "digits=6",
    "period=30",
  ].join("&");
  return `otpauth://totp/${label}?${query}`;
}

/** Eight one-time backup codes (plain). Store only hashes after showing once. */
export function generateBackupCodes(count = 8) {
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const left = String(randomInt(1000, 10000));
    const right = String(randomInt(1000, 10000));
    codes.push(`${left}-${right}`);
  }
  return codes;
}

export function hashBackupCode(code: string) {
  return sha256(code.trim().toUpperCase().replace(/\s+/g, ""));
}

export function normalizeBackupCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

/**
 * Verify a 6-digit TOTP. Default window ±2 steps (±60s) absorbs mild host clock skew.
 */
export function verifyTotpCode(secret: string, codeRaw: string, window = 2) {
  const code = codeRaw.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return false;
  const normalized = normalizeTotpSecret(secret);
  if (!normalized) return false;
  const counter = Math.floor(Date.now() / 1000 / 30);
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = generateTotp(normalized, counter + offset);
    const left = Buffer.from(expected);
    const right = Buffer.from(code);
    if (left.length === right.length && timingSafeEqual(left, right)) {
      return true;
    }
  }
  return false;
}

export function generateTotp(secret: string, counter: number) {
  const key = fromBase32(secret);
  const buffer = Buffer.alloc(8);
  let value = counter;
  for (let i = 7; i >= 0; i -= 1) {
    buffer[i] = value & 0xff;
    value = Math.floor(value / 256);
  }
  const hmac = createHmac("sha1", key).update(buffer).digest();
  const offset = hmac[hmac.length - 1]! & 0xf;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

function toBase32(buffer: Buffer) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function fromBase32(input: string) {
  const cleaned = normalizeTotpSecret(input);
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * When true, owner / admin / staff must enroll and use TOTP at desk login.
 * Production defaults to required unless explicitly disabled with ADMIN_MFA_REQUIRED=0.
 */
export function adminMfaRequiredByPolicy() {
  const raw = process.env.ADMIN_MFA_REQUIRED?.trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "on") return true;
  return process.env.NODE_ENV === "production";
}

/** Desk roles that must satisfy MFA when policy is on. */
export function adminRoleRequiresMfa(role: string | undefined) {
  if (!adminMfaRequiredByPolicy()) return false;
  return role === "owner" || role === "admin" || role === "staff";
}
