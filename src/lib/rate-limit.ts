/**
 * Asynchronous sliding-window rate limiter.
 *
 * Production (cPanel MySQL): durable rows in `rate_limit_buckets` (no sync disk I/O).
 * Neon/Postgres: same table shape when DATABASE_URL is postgres.
 * Demo / no DB: in-memory only (no writeFileSync).
 */

import { clientIpFromRequest } from "@/lib/client-ip";
import { databaseAvailable, getDialect, getMysqlPool, getSql } from "@/db/client";

type Bucket = { timestamps: number[] };

const memoryBuckets = new Map<string, Bucket>();
const MAX_KEYS = 5_000;

let schemaReady: Promise<void> | null = null;

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

/** Pure sliding-window decision used by memory and DB backends. */
export function evaluateRateLimit(params: {
  timestamps: number[];
  limit: number;
  windowMs: number;
  now: number;
}): RateLimitResult & { timestamps: number[] } {
  const windowStart = params.now - params.windowMs;
  const timestamps = params.timestamps.filter((ts) => ts > windowStart);

  if (timestamps.length >= params.limit) {
    const oldest = timestamps[0] ?? params.now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + params.windowMs - params.now) / 1000));
    return { ok: false, retryAfterSec, timestamps };
  }

  timestamps.push(params.now);
  return {
    ok: true,
    remaining: Math.max(0, params.limit - timestamps.length),
    timestamps,
  };
}

function pruneMemory(now: number) {
  if (memoryBuckets.size <= MAX_KEYS) return;
  for (const [key, bucket] of memoryBuckets) {
    if (bucket.timestamps.every((ts) => now - ts > 24 * 60 * 60 * 1000)) {
      memoryBuckets.delete(key);
    }
  }
  while (memoryBuckets.size > MAX_KEYS) {
    const first = memoryBuckets.keys().next().value;
    if (!first) break;
    memoryBuckets.delete(first);
  }
}

function rateLimitMemory(params: {
  key: string;
  limit: number;
  windowMs: number;
  now: number;
}): RateLimitResult {
  const existing = memoryBuckets.get(params.key) ?? { timestamps: [] };
  const result = evaluateRateLimit({
    timestamps: existing.timestamps,
    limit: params.limit,
    windowMs: params.windowMs,
    now: params.now,
  });
  memoryBuckets.set(params.key, { timestamps: result.timestamps });
  pruneMemory(params.now);
  if (result.ok) return { ok: true, remaining: result.remaining };
  return { ok: false, retryAfterSec: result.retryAfterSec };
}

async function ensureRateLimitSchema() {
  if (!databaseAvailable()) return;
  if (!schemaReady) {
    schemaReady = (async () => {
      const dialect = getDialect();
      if (dialect === "mysql") {
        const pool = getMysqlPool();
        if (!pool) return;
        await pool.query(`
          CREATE TABLE IF NOT EXISTS rate_limit_buckets (
            bucket_key VARCHAR(191) NOT NULL,
            timestamps_json JSON NOT NULL,
            updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
              ON UPDATE CURRENT_TIMESTAMP(3),
            PRIMARY KEY (bucket_key)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
        return;
      }
      if (dialect === "postgres") {
        const sql = getSql();
        if (!sql) return;
        await sql`
          CREATE TABLE IF NOT EXISTS rate_limit_buckets (
            bucket_key text PRIMARY KEY,
            timestamps_json jsonb NOT NULL,
            updated_at timestamptz NOT NULL DEFAULT now()
          )
        `;
      }
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
}

function parseTimestampsJson(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return raw.filter((ts): ts is number => typeof ts === "number");
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((ts): ts is number => typeof ts === "number");
      }
    } catch {
      return [];
    }
  }
  return [];
}

async function rateLimitMysql(params: {
  key: string;
  limit: number;
  windowMs: number;
  now: number;
}): Promise<RateLimitResult> {
  const pool = getMysqlPool();
  if (!pool) return rateLimitMemory(params);

  await ensureRateLimitSchema();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT timestamps_json FROM rate_limit_buckets WHERE bucket_key = ? FOR UPDATE`,
      [params.key],
    );
    const row = (rows as Array<{ timestamps_json: unknown }>)[0];
    const existing = parseTimestampsJson(row?.timestamps_json);
    const result = evaluateRateLimit({
      timestamps: existing,
      limit: params.limit,
      windowMs: params.windowMs,
      now: params.now,
    });
    const payload = JSON.stringify(result.timestamps);
    await connection.query(
      `INSERT INTO rate_limit_buckets (bucket_key, timestamps_json, updated_at)
       VALUES (?, CAST(? AS JSON), CURRENT_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE
         timestamps_json = VALUES(timestamps_json),
         updated_at = CURRENT_TIMESTAMP(3)`,
      [params.key, payload],
    );
    await connection.commit();
    if (result.ok) return { ok: true, remaining: result.remaining };
    return { ok: false, retryAfterSec: result.retryAfterSec };
  } catch (error) {
    await connection.rollback();
    console.error("[rate-limit] MySQL backend failed; using memory", error);
    return rateLimitMemory(params);
  } finally {
    connection.release();
  }
}

async function rateLimitPostgres(params: {
  key: string;
  limit: number;
  windowMs: number;
  now: number;
}): Promise<RateLimitResult> {
  const sql = getSql();
  if (!sql) return rateLimitMemory(params);

  await ensureRateLimitSchema();
  try {
    // Neon HTTP driver has no interactive transactions; use upsert with read-modify-write.
    const rows = await sql`
      SELECT timestamps_json FROM rate_limit_buckets WHERE bucket_key = ${params.key} LIMIT 1
    `;
    const existing = parseTimestampsJson(
      (rows[0] as { timestamps_json?: unknown } | undefined)?.timestamps_json,
    );
    const result = evaluateRateLimit({
      timestamps: existing,
      limit: params.limit,
      windowMs: params.windowMs,
      now: params.now,
    });
    const payload = JSON.stringify(result.timestamps);
    await sql`
      INSERT INTO rate_limit_buckets (bucket_key, timestamps_json, updated_at)
      VALUES (${params.key}, ${payload}::jsonb, now())
      ON CONFLICT (bucket_key) DO UPDATE SET
        timestamps_json = EXCLUDED.timestamps_json,
        updated_at = now()
    `;
    if (result.ok) return { ok: true, remaining: result.remaining };
    return { ok: false, retryAfterSec: result.retryAfterSec };
  } catch (error) {
    console.error("[rate-limit] Postgres backend failed; using memory", error);
    return rateLimitMemory(params);
  }
}

export async function rateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): Promise<RateLimitResult> {
  const now = params.now ?? Date.now();
  const args = { key: params.key, limit: params.limit, windowMs: params.windowMs, now };
  const dialect = getDialect();
  if (dialect === "mysql") return rateLimitMysql(args);
  if (dialect === "postgres") return rateLimitPostgres(args);
  return rateLimitMemory(args);
}

/** Best-effort client key from request headers (proxy-aware; see client-ip.ts). */
export function clientKeyFromRequest(request: Request, prefix: string) {
  const ip = clientIpFromRequest(request) || "unknown";
  return `${prefix}:${ip}`;
}

/** Test helper — clears memory buckets (DB rows are left alone). */
export function resetRateLimitBuckets(_options?: { persist?: boolean; reload?: boolean }) {
  memoryBuckets.clear();
}

/** @deprecated No sync file store; kept for older tests. */
export function flushRateLimitStore() {
  /* no-op — durable store is MySQL/Postgres when configured */
}

/** @deprecated File store removed; returns empty string. */
export function rateLimitStorePath() {
  return "";
}
