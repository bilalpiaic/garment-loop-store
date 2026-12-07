/**
 * Process-local sliding-window rate limiter (SEC-018).
 *
 * Durability: buckets live in this Node process only — they reset on restart and
 * are not shared across workers. That is acceptable for single-node cPanel /
 * Passenger (one app process behind Apache). Adding Redis/DB-backed limiting is
 * justified only when running multiple Node instances without a sticky edge.
 */

type Bucket = { timestamps: number[] };

const buckets = new Map<string, Bucket>();

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

export function rateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  const now = params.now ?? Date.now();
  const windowStart = now - params.windowMs;
  const existing = buckets.get(params.key) ?? { timestamps: [] };
  const timestamps = existing.timestamps.filter((ts) => ts > windowStart);

  if (timestamps.length >= params.limit) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + params.windowMs - now) / 1000));
    buckets.set(params.key, { timestamps });
    return { ok: false, retryAfterSec };
  }

  timestamps.push(now);
  buckets.set(params.key, { timestamps });
  return { ok: true, remaining: Math.max(0, params.limit - timestamps.length) };
}

/** Best-effort client key from request headers (proxy-aware). */
export function clientKeyFromRequest(request: Request, prefix: string) {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ip =
    (forwarded ? forwarded.split(",")[0]?.trim() : "") ||
    realIp?.trim() ||
    "unknown";
  return `${prefix}:${ip}`;
}

/** Test helper — clears all buckets. */
export function resetRateLimitBuckets() {
  buckets.clear();
}
