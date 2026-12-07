/**
 * Durable inventory helpers (SEC-010) — conditional UPDATEs so multi-request
 * checkouts cannot oversell when the process-local platform lock is not enough.
 *
 * Covers MySQL and Neon/Postgres inventory tables. Demo/memory remains process-
 * local via `withLock("platform")` (single Node on cPanel).
 *
 * General platform_state saves must not blindly overwrite inventory rows;
 * stock changes go through these helpers (or absolute set for admin adjust).
 */
import { getDialect, getMysqlPool, getSql } from "@/db/client";

export function mysqlInventoryActive() {
  return getDialect() === "mysql" && Boolean(getMysqlPool());
}

export function postgresInventoryActive() {
  return getDialect() === "postgres" && Boolean(getSql());
}

/** True when a durable inventory table backs stock mutations. */
export function dbInventoryActive() {
  return mysqlInventoryActive() || postgresInventoryActive();
}

type Line = { variantId: string; quantity: number };

function normalizeLines(lines: Line[]) {
  const merged = new Map<string, number>();
  for (const line of lines) {
    const id = line.variantId.trim();
    const qty = Math.trunc(line.quantity);
    if (!id || qty < 1) continue;
    merged.set(id, (merged.get(id) ?? 0) + qty);
  }
  return [...merged.entries()].map(([variantId, quantity]) => ({ variantId, quantity }));
}

async function mysqlDecrement(
  lines: Line[],
  seedStock?: Record<string, number>,
): Promise<{ ok: true } | { ok: false; variantId?: string; error: string }> {
  const pool = getMysqlPool();
  if (!pool) return { ok: true };

  const normalized = normalizeLines(lines);
  if (normalized.length === 0) return { ok: true };

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const line of normalized) {
      const seed = seedStock?.[line.variantId];
      if (seed !== undefined && Number.isFinite(seed) && seed >= 0) {
        await connection.query(
          `INSERT IGNORE INTO inventory (variant_id, stock) VALUES (?, ?)`,
          [line.variantId, Math.trunc(seed)],
        );
      }
      const [result] = await connection.query(
        `UPDATE inventory SET stock = stock - ? WHERE variant_id = ? AND stock >= ?`,
        [line.quantity, line.variantId, line.quantity],
      );
      const affected = (result as { affectedRows?: number }).affectedRows ?? 0;
      if (affected === 0) {
        throw Object.assign(new Error(`out of stock: ${line.variantId}`), {
          variantId: line.variantId,
        });
      }
    }
    await connection.commit();
    return { ok: true };
  } catch (error) {
    await connection.rollback();
    const variantId =
      error && typeof error === "object" && "variantId" in error
        ? String((error as { variantId: string }).variantId)
        : undefined;
    const message = error instanceof Error ? error.message : "Inventory update failed.";
    if (message.toLowerCase().includes("out of stock")) {
      return { ok: false, variantId, error: message };
    }
    console.error("[db-inventory] mysql decrement failed", error);
    return { ok: false, variantId, error: "Could not reserve inventory. Please try again." };
  } finally {
    connection.release();
  }
}

async function postgresDecrement(
  lines: Line[],
  seedStock?: Record<string, number>,
): Promise<{ ok: true } | { ok: false; variantId?: string; error: string }> {
  const sql = getSql();
  if (!sql) return { ok: true };

  const normalized = normalizeLines(lines);
  if (normalized.length === 0) return { ok: true };

  try {
    await sql`BEGIN`;
    for (const line of normalized) {
      const seed = seedStock?.[line.variantId];
      if (seed !== undefined && Number.isFinite(seed) && seed >= 0) {
        await sql`
          INSERT INTO inventory (variant_id, stock)
          VALUES (${line.variantId}, ${Math.trunc(seed)})
          ON CONFLICT (variant_id) DO NOTHING
        `;
      }
      const rows = await sql`
        UPDATE inventory
           SET stock = stock - ${line.quantity}
         WHERE variant_id = ${line.variantId}
           AND stock >= ${line.quantity}
     RETURNING variant_id
      `;
      if (!rows.length) {
        throw Object.assign(new Error(`out of stock: ${line.variantId}`), {
          variantId: line.variantId,
        });
      }
    }
    await sql`COMMIT`;
    return { ok: true };
  } catch (error) {
    try {
      await sql`ROLLBACK`;
    } catch {
      /* ignore */
    }
    const variantId =
      error && typeof error === "object" && "variantId" in error
        ? String((error as { variantId: string }).variantId)
        : undefined;
    const message = error instanceof Error ? error.message : "Inventory update failed.";
    if (message.toLowerCase().includes("out of stock")) {
      return { ok: false, variantId, error: message };
    }
    console.error("[db-inventory] postgres decrement failed", error);
    return { ok: false, variantId, error: "Could not reserve inventory. Please try again." };
  }
}

/** Ensure rows exist then conditional decrement (MySQL or Postgres). */
export async function dbDecrementStock(
  lines: Line[],
  seedStock?: Record<string, number>,
): Promise<{ ok: true } | { ok: false; variantId?: string; error: string }> {
  if (mysqlInventoryActive()) return mysqlDecrement(lines, seedStock);
  if (postgresInventoryActive()) return postgresDecrement(lines, seedStock);
  return { ok: true };
}

/** @deprecated Prefer dbDecrementStock */
export const mysqlDecrementStock = dbDecrementStock;

export async function dbIncrementStock(lines: Line[]): Promise<void> {
  const normalized = normalizeLines(lines);
  if (normalized.length === 0) return;

  if (mysqlInventoryActive()) {
    const pool = getMysqlPool();
    if (!pool) return;
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      for (const line of normalized) {
        await connection.query(
          `INSERT INTO inventory (variant_id, stock) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE stock = stock + VALUES(stock)`,
          [line.variantId, line.quantity],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      console.error("[db-inventory] mysql increment failed", error);
      throw error;
    } finally {
      connection.release();
    }
    return;
  }

  if (postgresInventoryActive()) {
    const sql = getSql();
    if (!sql) return;
    try {
      await sql`BEGIN`;
      for (const line of normalized) {
        await sql`
          INSERT INTO inventory (variant_id, stock)
          VALUES (${line.variantId}, ${line.quantity})
          ON CONFLICT (variant_id) DO UPDATE
            SET stock = inventory.stock + EXCLUDED.stock
        `;
      }
      await sql`COMMIT`;
    } catch (error) {
      try {
        await sql`ROLLBACK`;
      } catch {
        /* ignore */
      }
      console.error("[db-inventory] postgres increment failed", error);
      throw error;
    }
  }
}

/** @deprecated Prefer dbIncrementStock */
export const mysqlIncrementStock = dbIncrementStock;

/** Admin / product-editor absolute stock write. */
export async function dbSetStock(variantId: string, stock: number): Promise<void> {
  const id = variantId.trim();
  const next = Math.max(0, Math.trunc(stock));
  if (!id) return;

  if (mysqlInventoryActive()) {
    const pool = getMysqlPool();
    if (!pool) return;
    await pool.query(
      `INSERT INTO inventory (variant_id, stock) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE stock = VALUES(stock)`,
      [id, next],
    );
    return;
  }

  if (postgresInventoryActive()) {
    const sql = getSql();
    if (!sql) return;
    await sql`
      INSERT INTO inventory (variant_id, stock)
      VALUES (${id}, ${next})
      ON CONFLICT (variant_id) DO UPDATE SET stock = EXCLUDED.stock
    `;
  }
}

/** @deprecated Prefer dbSetStock */
export const mysqlSetStock = dbSetStock;
