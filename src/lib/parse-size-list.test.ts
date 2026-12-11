import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSizeList } from "@/lib/catalog";

describe("parseSizeList", () => {
  it("splits commas spaces and slashes", () => {
    assert.deepEqual(parseSizeList("S, M, L"), ["S", "M", "L"]);
    assert.deepEqual(parseSizeList("xs s m / xl"), ["XS", "S", "M", "XL"]);
  });

  it("dedupes case-insensitively", () => {
    assert.deepEqual(parseSizeList("S, s, M"), ["S", "M"]);
  });
});
