import { describe, expect, it } from "vitest";
import { SAMPLE_JWT } from "./jwt";
import {
  DECODE_JWT_TOOL_NAME,
  decodeJwtPreview,
  decodeJwtTool,
  type DecodeJwtResult,
} from "./webmcp";

const b64url = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const CUSTOM_TOKEN = [
  b64url({ alg: "HS256", typ: "JWT" }),
  b64url({ sub: "u1", exp: 2_000_000_000, iat: 1_700_000_000, nbf: 1_800_000_000 }),
  "c2ln",
].join(".");

describe("decodeJwtPreview", () => {
  it("decodes the sample token and flags it expired", () => {
    const result = decodeJwtPreview({ token: SAMPLE_JWT }, Date.UTC(2026, 0, 1));
    expect(result.error).toBeUndefined();
    expect(result.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(result.payload.sub).toBe("1234567890");
    expect(result.payload.name).toBe("John Doe");
    expect(result.expired).toBe(true);
    expect(result.notYetValid).toBe(false);
    expect(result.expiresAt).toBe("2018-01-18T01:30:22.000Z");
    // The sample token sets iat and exp to the same instant (1516239022).
    expect(result.issuedAt).toBe("2018-01-18T01:30:22.000Z");
    expect(result.signatureBytes).toBe(32);
    expect(result.signatureVerified).toBe(false);
  });

  it("reports future exp and pending nbf for a custom token", () => {
    const result = decodeJwtPreview({ token: CUSTOM_TOKEN }, 1_700_000_000_000);
    expect(result.expired).toBe(false);
    expect(result.notYetValid).toBe(true);
    expect(result.expiresAt).toBe("2033-05-18T03:33:20.000Z");
    expect(result.issuedAt).toBe("2023-11-14T22:13:20.000Z");
    expect(result.notBefore).toBe("2027-01-15T08:00:00.000Z");
    expect(result.payload.sub).toBe("u1");
  });

  it("accepts a Bearer prefix", () => {
    const result = decodeJwtPreview({ token: `Bearer ${SAMPLE_JWT}` }, Date.UTC(2026, 0, 1));
    expect(result.error).toBeUndefined();
    expect(result.payload.name).toBe("John Doe");
  });

  it("returns errors instead of throwing", () => {
    expect(decodeJwtPreview({}).error).toContain("token is required");
    expect(decodeJwtPreview({ token: "only.two" }).error).toContain("3 dot-separated");
    const garbage = decodeJwtPreview({ token: "!!.!!.!!" });
    expect(garbage.error).toContain("Could not decode JWT");
    expect(garbage.header).toEqual({});
    expect(garbage.signatureVerified).toBe(false);
  });
});

describe("decodeJwtTool", () => {
  it("declares a read-only, signature-unverified tool", async () => {
    const tool = decodeJwtTool();
    expect(tool.name).toBe(DECODE_JWT_TOOL_NAME);
    expect(tool.description).toContain("NOT verified");
    expect(tool.annotations.readOnlyHint).toBe(true);
    expect(tool.annotations.untrustedContentHint).toBe(true);

    const result = (await tool.execute({ token: SAMPLE_JWT })) as DecodeJwtResult;
    expect(result.header.alg).toBe("HS256");
    expect(result.signatureVerified).toBe(false);
  });
});
