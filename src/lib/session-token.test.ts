import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hashSessionToken,
  isHashedSessionId,
  sessionTokenMatches,
} from "./session-token";

describe("session-token", () => {
  it("hashes tokens with sha256 hex", () => {
    const token = "a".repeat(64);
    const hashed = hashSessionToken(token);
    assert.equal(hashed.length, 64);
    assert.equal(isHashedSessionId(hashed), true);
    assert.equal(sessionTokenMatches(hashed, token), true);
    assert.equal(sessionTokenMatches(hashed, "other"), false);
  });

  it("still matches legacy plaintext session ids", () => {
    const legacy = "plain-session-token-value";
    assert.equal(sessionTokenMatches(legacy, legacy), true);
    assert.equal(sessionTokenMatches(legacy, "nope"), false);
    assert.equal(isHashedSessionId(legacy), false);
  });
});
