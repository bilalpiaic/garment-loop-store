/**
 * MySQL inventory helpers — conditional UPDATEs so multi-request checkouts
 * cannot oversell when the process-local platform lock is not enough.
 *
 * General platform_state saves must not blindly overwrite inventory rows;
 * stock changes go through these helpers (or absolute set for admin adjust).
 */
import { getDialect, getMysqlPool } from "@/db/client";

export function mysqlInventoryActive() {
  return getDialect() === "mysql" && Boolean(getMysqlPool());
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

/** Ensure rows exist (INSERT IGNORE) then conditional decrement. */
export async function mysqlDecrementStock(
  lines: Line[],
  seedStock?: Record<string, number>,
): Promise<{ ok: true } | { ok: false; variantId?: string; error: string }> {
  const pool = getMysqlPool();
  if (!pool || getDialect() !== "mysql") return { ok: true };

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
    console.error("[mysql-inventory] decrement failed", error);
    return { ok: false, variantId, error: "Could not reserve inventory. Please try again." };
  } finally {
    connection.release();
  }
}

export async function mysqlIncrementStock(lines: Line[]): Promise<void> {
  const pool = getMysqlPool();
  if (!pool || getDialect() !== "mysql") return;

  const normalized = normalizeLines(lines);
  if (normalized.length === 0) return;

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
    console.error("[mysql-inventory] increment failed", error);
    throw error;
  } finally {
    connection.release();
  }
}

/** Admin / product-editor absolute stock write. */
export async function mysqlSetStock(variantId: string, stock: number): Promise<void> {
  const pool = getMysqlPool();
  if (!pool || getDialect() !== "mysql") return;
  const id = variantId.trim();
  const next = Math.max(0, Math.trunc(stock));
  if (!id) return;
  await pool.query(
    `INSERT INTO inventory (variant_id, stock) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE stock = VALUES(stock)`,
    [id, next],
  );
}
