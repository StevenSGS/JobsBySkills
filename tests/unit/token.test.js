// Unit tests for token signing and verification.
//
// The signature is the only thing standing between a visitor and another
// account, so the failure modes are worth pinning down without a database.

import { describe, it, expect } from "vitest";
import { sign, verify, makeToken } from "../../src/api/lib/token.js";

describe("token verification", () => {
  it("round-trips a token it signed itself", () => {
    const payload = verify(makeToken({ role: "user", id: 7, email: "a@b.co", name: "A" }));
    expect(payload.role).toBe("user");
    expect(payload.id).toBe(7);
  });

  it("rejects a token whose payload was edited", () => {
    const token = makeToken({ role: "user", id: 7, email: "a@b.co", name: "A" });
    const [body, mac] = token.split(".");
    const tampered = Buffer.from(JSON.stringify({
      role: "company", id: 1, email: "a@b.co", name: "A",
      exp: Math.floor(Date.now() / 1000) + 9999,
    })).toString("base64url");
    expect(verify(`${tampered}.${mac}`)).toBeNull();
    expect(body).toBeTruthy();
  });

  it("rejects a token with no expiry claim", () => {
    // This is the important one: `if (payload.exp && ...)` treated a missing
    // claim as "never expires", so a hand-built payload lived forever.
    expect(verify(sign({ role: "user", id: 1 }))).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = sign({ role: "user", id: 1, exp: Math.floor(Date.now() / 1000) - 10 });
    expect(verify(token)).toBeNull();
  });

  it("rejects a token with an alg:none style payload", () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const body = Buffer.from(JSON.stringify({ role: "user", id: 1, exp: 9999999999 })).toString("base64url");
    expect(verify(`${header}.${body}.`)).toBeNull();
  });

  it("rejects junk without throwing", () => {
    expect(verify("")).toBeNull();
    expect(verify("nope")).toBeNull();
    expect(verify("a.b.c")).toBeNull();
    expect(verify(null)).toBeNull();
  });
});
