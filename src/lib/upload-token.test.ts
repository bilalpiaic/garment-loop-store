import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { issueUploadToken, uploadTokenTtlMs, verifyUploadToken } from "./upload-token";

describe("upload-token", () => {
  it("issues a verifiable short-lived token", () => {
    const now = 1_700_000_000_000;
    const issued = issueUploadToken(now);
    assert.match(issued.token, /^glu1\./);
    assert.equal(verifyUploadToken(issued.token, now + 1_000).ok, true);
    assert.equal(issued.expiresInSec, Math.floor(uploadTokenTtlMs() / 1000));
  });

  it("rejects expired and tampered tokens", () => {
    const now = 1_700_000_000_000;
    const issued = issueUploadToken(now);
    const expired = verifyUploadToken(issued.token, now + uploadTokenTtlMs() + 1);
    assert.equal(expired.ok, false);

    const tampered = `${issued.token.slice(0, -4)}xxxx`;
    assert.equal(verifyUploadToken(tampered, now).ok, false);
    assert.equal(verifyUploadToken("not-a-token", now).ok, false);
  });
});
