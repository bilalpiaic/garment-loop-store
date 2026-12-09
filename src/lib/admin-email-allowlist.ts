/**
 * Desk Google/password login email allowlist.
 *
 * Sources (merged, lowercased, de-duplicated):
 * - OWNER_EMAIL — must be the Gmail address returned by Google OAuth
 *   (not a custom-domain seed like admin@example.com unless that is the Google account)
 * - ADMIN_ALLOWED_EMAILS — comma-separated allowlist
 * - ADMIN_EMAIL — bootstrap seed email (included when set)
 *
 * Production fails closed when the merged list is empty (no desk login until
 * OWNER_EMAIL / ADMIN_ALLOWED_EMAILS / ADMIN_EMAIL is set).
 * Non-production fails open when empty so local demo seed still works.
 */

function pushEmail(into: Set<string>, raw: string | undefined) {
  const email = raw?.trim().toLowerCase();
  if (email && email.includes("@")) into.add(email);
}

export function adminEmailAllowlist(): string[] | null {
  const emails = new Set<string>();
  pushEmail(emails, process.env.OWNER_EMAIL);
  const allowed = process.env.ADMIN_ALLOWED_EMAILS?.trim();
  if (allowed) {
    for (const part of allowed.split(",")) pushEmail(emails, part);
  }
  pushEmail(emails, process.env.ADMIN_EMAIL);
  return emails.size ? [...emails] : null;
}

/** True when the merged allowlist has at least one address. */
export function adminEmailAllowlistConfigured() {
  return adminEmailAllowlist() !== null;
}

/**
 * Whether this email may complete desk factor-1 (Google or emergency password).
 * Does not grant a session by itself — caller still requires an active adminUsers row + MFA.
 */
export function isAdminEmailAllowed(emailRaw: string): boolean {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !email.includes("@")) return false;
  const list = adminEmailAllowlist();
  if (!list) {
    // Production: refuse everyone until OWNER_EMAIL / ADMIN_ALLOWED_EMAILS / ADMIN_EMAIL is set.
    if (process.env.NODE_ENV === "production") return false;
    return true;
  }
  return list.includes(email);
}

/** Generic message — never reveal whether the email is unknown vs not allowlisted. */
export const ADMIN_LOGIN_DENIED_MESSAGE = "Google sign-in failed. Try again.";
