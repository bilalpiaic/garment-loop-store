import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mysqlDateToSec,
  orderNeedsMysqlUpsert,
  orderUpdatedAtSec,
} from "./mysql-state-save";

describe("mysql-state-save helpers", () => {
  it("detects new orders as needing upsert", () => {
    assert.equal(
      orderNeedsMysqlUpsert(
        { createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
        null,
      ),
      true,
    );
  });

  it("skips unchanged updatedAt (second resolution)", () => {
    const iso = "2026-06-15T12:34:56.789Z";
    const sec = orderUpdatedAtSec({ createdAt: iso, updatedAt: iso });
    assert.equal(mysqlDateToSec(new Date(iso)), sec);
    assert.equal(
      orderNeedsMysqlUpsert({ createdAt: iso, updatedAt: iso }, new Date(iso)),
      false,
    );
  });

  it("upserts when updatedAt advances", () => {
    assert.equal(
      orderNeedsMysqlUpsert(
        {
          createdAt: "2026-06-15T12:34:56.000Z",
          updatedAt: "2026-06-15T12:35:10.000Z",
        },
        new Date("2026-06-15T12:34:56.000Z"),
      ),
      true,
    );
  });
});
