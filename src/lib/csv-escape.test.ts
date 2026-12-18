import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeCsvCell } from "./csv-escape";

describe("escapeCsvCell", () => {
  it("prefixes formula-like values", () => {
    assert.equal(escapeCsvCell("=1+1"), "'=1+1");
    assert.equal(escapeCsvCell("+cmd"), "'+cmd");
    assert.equal(escapeCsvCell("-2+3"), "'-2+3");
    assert.equal(escapeCsvCell("@sum"), "'@sum");
  });

  it("quotes commas and quotes", () => {
    assert.equal(escapeCsvCell('a,b'), '"a,b"');
    assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  });

  it("leaves safe text alone", () => {
    assert.equal(escapeCsvCell("GL-0001"), "GL-0001");
    assert.equal(escapeCsvCell("plain title"), "plain title");
  });
});
