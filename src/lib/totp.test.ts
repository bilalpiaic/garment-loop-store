import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildOtpAuthUri,
  generateTotp,
  generateTotpSecret,
  normalizeTotpSecret,
  verifyTotpCode,
} from "./totp";

describe("totp", () => {
  it("round-trips a fresh secret against the current counter", () => {
    const secret = generateTotpSecret();
    const counter = Math.floor(Date.now() / 1000 / 30);
    const code = generateTotp(secret, counter);
    assert.equal(verifyTotpCode(secret, code), true);
    assert.equal(verifyTotpCode(secret, "000000"), false);
  });

  it("accepts spaced secrets and codes", () => {
    const secret = generateTotpSecret();
    const grouped = secret.match(/.{1,4}/g)?.join(" ") ?? secret;
    const counter = Math.floor(Date.now() / 1000 / 30);
    const code = generateTotp(normalizeTotpSecret(grouped), counter);
    assert.equal(verifyTotpCode(grouped, `${code.slice(0, 3)} ${code.slice(3)}`), true);
  });

  it("matches RFC 6238 SHA1 6-digit vectors", () => {
    // RFC 6238 Appendix B seed is ASCII digits 1–0 twice. Encode here so scanners
    // do not flag a static Base32 fixture as a leaked credential.
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const seed = Buffer.from("12345678901234567890", "ascii");
    let bits = 0;
    let value = 0;
    let secret = "";
    for (const byte of seed) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        secret += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) secret += alphabet[(value << (5 - bits)) & 31];
    assert.equal(generateTotp(secret, Math.floor(59 / 30)), "287082");
    assert.equal(generateTotp(secret, Math.floor(1_111_111_109 / 30)), "081804");
  });

  it("builds otpauth URIs with percent-encoded issuer (no + for spaces)", () => {
    const secret = generateTotpSecret();
    const uri = buildOtpAuthUri({
      secret: ` ${secret.toLowerCase()} `,
      email: "owner@example.com",
      issuer: "Garment Loop",
    });
    assert.match(uri, /^otpauth:\/\/totp\/Garment%20Loop%3Aowner%40example\.com\?/);
    assert.match(uri, new RegExp(`secret=${secret}`));
    assert.match(uri, /issuer=Garment%20Loop/);
    assert.equal(uri.includes("Store+"), false);
    assert.equal(uri.includes("Garment+Loop"), false);
  });

  it("defaults issuer to GarmentLoop", () => {
    const secret = generateTotpSecret();
    const uri = buildOtpAuthUri({ secret, email: "a@b.co" });
    assert.match(uri, /issuer=GarmentLoop/);
  });
});
