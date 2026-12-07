import { timingSafeEqual } from "node:crypto";

function safeEqualText(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function tokensMatch(expected: string | undefined, provided: string | undefined) {
  if (!expected || !provided) return false;
  return safeEqualText(expected, provided);
}

export function emailsMatch(expected: string | undefined, provided: string | undefined) {
  if (!expected || !provided) return false;
  return safeEqualText(expected.trim().toLowerCase(), provided.trim().toLowerCase());
}
