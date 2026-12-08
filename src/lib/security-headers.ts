/** Baseline HTTP security headers for all responses. */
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
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self' https://accounts.google.com",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline'",
      // Dropped 'unsafe-eval' (OWASP / ecommerce 2026). Keep 'unsafe-inline' for Next/Stripe bootstraps until nonces land.
      "script-src 'self' 'unsafe-inline' https://js.stripe.com https://www.googletagmanager.com https://connect.facebook.net",
      "connect-src 'self' https://api.stripe.com https://photon.komoot.io https://www.google-analytics.com https://www.facebook.com https://*.neon.tech",
      "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
    ].join("; "),
  },
];

export function applySecurityHeaders(headers: { set(name: string, value: string): void }) {
  for (const header of SECURITY_HEADERS) {
    headers.set(header.key, header.value);
  }
}
