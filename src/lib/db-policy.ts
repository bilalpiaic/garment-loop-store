/**
 * When a database URL is configured, production (and opt-in) must fail closed
 * rather than silently writing orders/auth to the demo memory/file store.
 */

export function demoFallbackAllowed() {
  if (process.env.ALLOW_DEMO_FALLBACK === "1" || process.env.ALLOW_DEMO_FALLBACK === "true") {
    return true;
  }
  // Local/dev without explicit production lock may use demo fallback for DX.
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return true;
}

export class DatabaseUnavailableError extends Error {
  readonly status = 503;
  constructor(message = "Database unavailable. Retry shortly.") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}
