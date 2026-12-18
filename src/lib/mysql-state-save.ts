import type { Order } from "@/lib/order-model";

/** Second-resolution compare — MySQL TIMESTAMP often drops fractional seconds. */
export function orderUpdatedAtSec(order: Pick<Order, "updatedAt" | "createdAt">) {
  const ms = new Date(order.updatedAt ?? order.createdAt).getTime();
  if (!Number.isFinite(ms)) return 0;
  return Math.floor(ms / 1000);
}

export function mysqlDateToSec(value: unknown): number | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  const ms = date.getTime();
  if (!Number.isFinite(ms)) return null;
  return Math.floor(ms / 1000);
}

/** True when the order is new or its updatedAt moved vs the DB row. */
export function orderNeedsMysqlUpsert(
  order: Pick<Order, "updatedAt" | "createdAt">,
  existingUpdatedAt: unknown,
) {
  const existingSec = mysqlDateToSec(existingUpdatedAt);
  if (existingSec === null) return true;
  return orderUpdatedAtSec(order) !== existingSec;
}

export class MysqlStateConflictError extends Error {
  constructor(message = "platform_state version conflict — retry the mutation.") {
    super(message);
    this.name = "MysqlStateConflictError";
  }
}
