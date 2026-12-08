/**
 * Durable sliding-window rate limiter (SEC-018).
 *
 * Single-node cPanel / Passenger: persists buckets to a JSON file under
 * `.data/rate-limit.json` so limits survive process restarts. Memory is the
 * hot path; file sync is best-effort and coalesced.
 *
 * Multi-instance Node still needs a shared store (Redis / DB) — document that
 * as External if the host scales out.
 */

import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

type Bucket = { timestamps: number[] };

const buckets = new Map<string, Bucket>();
let loaded = false;
let dirty = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const FLUSH_MS = 750;
const MAX_KEYS = 5_000;

function dataPath() {
  const override = process.env.RATE_LIMIT_STORE_PATH?.trim();
  if (override) return override;
  // Statically scoped under `.data/` so Turbopack does not trace the whole project.
  return join(process.cwd(), ".data", "rate-limit.json");
}

function loadFromDisk() {
  if (loaded) return;
  loaded = true;
  try {
    const path = dataPath();
    if (!existsSync(/*turbopackIgnore: true*/ path)) return;
    const raw = readFileSync(/*turbopackIgnore: true*/ path, "utf8");
    const parsed = JSON.parse(raw) as Record<string, number[]>;
    if (!parsed || typeof parsed !== "object") return;
    for (const [key, timestamps] of Object.entries(parsed)) {
      if (!Array.isArray(timestamps)) continue;
      buckets.set(key, {
        timestamps: timestamps.filter((ts) => typeof ts === "number"),
      });
    }
  } catch (error) {
    console.error("[rate-limit] failed to load durable store", error);
  }
}

function scheduleFlush() {
  dirty = true;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushToDisk();
  }, FLUSH_MS);
  if (typeof flushTimer === "object" && "unref" in flushTimer) {
    flushTimer.unref();
  }
}

function flushToDisk() {
  if (!dirty) return;
  dirty = false;
  try {
    const path = dataPath();
    mkdirSync(/*turbopackIgnore: true*/ dirname(path), { recursive: true });
    const payload: Record<string, number[]> = {};
    for (const [key, bucket] of buckets) {
      payload[key] = bucket.timestamps;
    }
    const tmp = `${path}.${process.pid}.tmp`;
    // 0o600 — buckets include client IPs; keep the file owner-readable only.
    writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify(payload), { mode: 0o600 });
    renameSync(/*turbopackIgnore: true*/ tmp, /*turbopackIgnore: true*/ path);
    try {
      chmodSync(/*turbopackIgnore: true*/ path, 0o600);
    } catch {
      /* best-effort on hosts that ignore chmod */
    }
  } catch (error) {
    dirty = true;
    console.error("[rate-limit] failed to persist durable store", error);
  }
}

function pruneStale(now: number) {
  if (buckets.size <= MAX_KEYS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.timestamps.every((ts) => now - ts > 24 * 60 * 60 * 1000)) {
      buckets.delete(key);
    }
  }
  while (buckets.size > MAX_KEYS) {
    const first = buckets.keys().next().value;
    if (!first) break;
    buckets.delete(first);
  }
}

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

export function rateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  loadFromDisk();
  const now = params.now ?? Date.now();
  const windowStart = now - params.windowMs;
  const existing = buckets.get(params.key) ?? { timestamps: [] };
  const timestamps = existing.timestamps.filter((ts) => ts > windowStart);

  if (timestamps.length >= params.limit) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + params.windowMs - now) / 1000));
    buckets.set(params.key, { timestamps });
    scheduleFlush();
    return { ok: false, retryAfterSec };
  }

  timestamps.push(now);
  buckets.set(params.key, { timestamps });
  pruneStale(now);
  scheduleFlush();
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

/** Test helper — clears all buckets and optionally the durable file. */
export function resetRateLimitBuckets(options?: { persist?: boolean; reload?: boolean }) {
  buckets.clear();
  loaded = !options?.reload;
  dirty = Boolean(options?.persist);
  if (options?.persist) {
    flushToDisk();
  } else {
    dirty = false;
  }
}

/** Test / ops helper — force a durable flush now. */
export function flushRateLimitStore() {
  dirty = true;
  flushToDisk();
}

export function rateLimitStorePath() {
  return dataPath();
}
