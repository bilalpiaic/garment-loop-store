import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { serializeJsonLd } from "@/components/json-ld";

describe("serializeJsonLd", () => {
  it("escapes angle brackets that could break script tags", () => {
    const raw = serializeJsonLd({ name: "a</script><script>alert(1)" });
    assert.equal(raw.includes("<"), false);
    assert.match(raw, /\\u003c/);
  });

  it("round-trips safe JSON", () => {
    const data = { "@type": "Organization", name: "GarmentLoop" };
    assert.deepEqual(JSON.parse(serializeJsonLd(data)), data);
  });
});
