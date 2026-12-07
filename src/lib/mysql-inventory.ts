/**
 * Backward-compatible re-exports — durable inventory lives in `db-inventory.ts`
 * (MySQL + Neon/Postgres conditional UPDATEs).
 */
export {
  dbDecrementStock,
  dbIncrementStock,
  dbInventoryActive,
  dbSetStock,
  mysqlDecrementStock,
  mysqlIncrementStock,
  mysqlInventoryActive,
  mysqlSetStock,
  postgresInventoryActive,
} from "@/lib/db-inventory";
