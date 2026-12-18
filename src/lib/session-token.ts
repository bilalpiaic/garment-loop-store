import { sha256 } from "@/lib/password";
import { tokensMatch } from "@/lib/safe-equal";

/** Persist only SHA-256 hex digests of session cookie values. */
export function hashSessionToken(token: string) {
  return sha256(token);
}

/**
 * Match a cookie token against a stored session id.
 * Accepts hashed ids (current) and legacy plaintext ids (pre-migration).
 */
export function sessionTokenMatches(storedId: string, cookieToken: string) {
  if (!storedId || !cookieToken) return false;
  if (tokensMatch(storedId, hashSessionToken(cookieToken))) return true;
  // Legacy: session id was the raw token.
  return tokensMatch(storedId, cookieToken);
}

/** True when the stored id already looks like a SHA-256 hex digest. */
export function isHashedSessionId(storedId: string) {
  return /^[a-f0-9]{64}$/i.test(storedId);
}
