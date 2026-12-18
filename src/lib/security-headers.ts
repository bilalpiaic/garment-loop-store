/** Non-CSP baseline headers (CSP is request-scoped with a nonce). */
export const SECURITY_HEADERS: Array<{ key: string; value: string }> = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(self)",
  },
];

export function createCspNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

/**
 * Nonce-based CSP for HTML responses.
 * - Scripts: nonce + strict-dynamic (no 'unsafe-inline'). Stripe / GTM / Meta hosts kept as
 *   fallback for older browsers; CSP3 ignores hosts when strict-dynamic is present.
 * - Styles: 'unsafe-inline' retained (Tailwind / component libraries).
 * - connect-src: no *.neon.tech (DB is server-side only).
 */
export function buildContentSecurityPolicy(
  nonce: string,
  options?: { isDev?: boolean },
): string {
  const isDev = options?.isDev ?? process.env.NODE_ENV === "development";
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "https://js.stripe.com",
    "https://www.googletagmanager.com",
    "https://connect.facebook.net",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https://accounts.google.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline'",
    `script-src ${scriptSrc}`,
    [
      "connect-src 'self'",
      "https://api.stripe.com",
      "https://*.stripe.com",
      "https://photon.komoot.io",
      "https://www.google-analytics.com",
      "https://region1.google-analytics.com",
      "https://analytics.google.com",
      "https://www.facebook.com",
      "https://*.facebook.com",
    ].join(" "),
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
  ].join("; ");
}

export function applySecurityHeaders(
  headers: { set(name: string, value: string): void },
  options?: { nonce?: string; isDev?: boolean },
) {
  for (const header of SECURITY_HEADERS) {
    headers.set(header.key, header.value);
  }
  if (options?.nonce) {
    headers.set(
      "Content-Security-Policy",
      buildContentSecurityPolicy(options.nonce, { isDev: options.isDev }),
    );
  }
}
