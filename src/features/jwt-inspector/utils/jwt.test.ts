import { describe, expect, it } from "vitest";
import { claimStatus, decodeJwt, relativeFromNow, SAMPLE_JWT } from "./jwt";

const b64url = (obj: unknown) =>
  btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("jwt inspector", () => {
  it("decodes header and payload of the classic example", () => {
    const d = decodeJwt(SAMPLE_JWT);
    expect(d.header).toMatchObject({ alg: "HS256", typ: "JWT" });
    expect(d.payload).toMatchObject({ name: "John Doe", sub: "1234567890" });
    expect(d.signatureBytes).toBeGreaterThan(0);
  });
  it("flags expired and not-yet-valid tokens", () => {
    const expired = decodeJwt(SAMPLE_JWT);
    expect(claimStatus(expired.payload).expired).toBe(true);
    const future = { exp: 4102444800, nbf: 4102444800 };
    expect(claimStatus(future).expired).toBe(false);
    expect(claimStatus(future).notYetValid).toBe(true);
  });
  it("rejects malformed tokens with actionable errors", () => {
    expect(() => decodeJwt("only.two")).toThrow(/3 dot-separated/);
    expect(() => decodeJwt("@@@.@@@.@@@")).toThrow();
    expect(relativeFromNow(Date.now() / 1000 + 3600)).toContain("in 1h");
  });
  it("accepts tokens built by a test helper", () => {
    const t = `${b64url({ alg: "none" })}.${b64url({ sub: "u1", exp: 4102444800 })}.`;
    expect(decodeJwt(t).payload.sub).toBe("u1");
  });
});
