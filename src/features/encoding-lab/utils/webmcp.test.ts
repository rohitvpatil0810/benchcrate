import { describe, expect, it } from "vitest";
import {
  DECODE_BASE64_TOOL_NAME,
  ENCODE_BASE64_TOOL_NAME,
  base64DecodeTool,
  base64EncodeTool,
  decodeBase64Text,
  encodeBase64Text,
  type Base64DecodeResult,
  type Base64EncodeResult,
} from "./webmcp";

describe("encodeBase64Text", () => {
  it("encodes ASCII and reports UTF-8 byte length", () => {
    const result = encodeBase64Text({ text: "hello" });
    expect(result.encoded).toBe("aGVsbG8=");
    expect(result.byteLength).toBe(5);
    expect(result.error).toBeUndefined();
  });

  it("handles unicode text", () => {
    const result = encodeBase64Text({ text: "héllo" });
    expect(result.encoded).toBe("aMOpbGxv");
    expect(result.byteLength).toBe(6);
  });

  it("supports URL-safe alphabet without padding", () => {
    // "?>>" (3 bytes) encodes with a "+" and no padding in standard base64.
    expect(encodeBase64Text({ text: "?>>" }).encoded).toBe("Pz4+");
    const urlSafe = encodeBase64Text({ text: "?>>", urlSafe: true });
    expect(urlSafe.encoded).toBe("Pz4-");
    expect(urlSafe.urlSafe).toBe(true);
    // U+FFFF encodes to "77+/" standard, "77-_" URL-safe.
    expect(encodeBase64Text({ text: "\uffff" }).encoded).toBe("77+/");
    expect(encodeBase64Text({ text: "\uffff", urlSafe: true }).encoded).toBe("77-_");
  });

  it("returns errors instead of throwing", () => {
    expect(encodeBase64Text({}).error).toContain("text is required");
    expect(encodeBase64Text({ text: 42 }).error).toContain("text is required");
    expect(encodeBase64Text({ text: "x", urlSafe: "yes" }).error).toContain(
      "urlSafe must be a boolean",
    );
  });
});

describe("decodeBase64Text", () => {
  it("decodes standard base64 with padding", () => {
    const result = decodeBase64Text({ text: "aGVsbG8=" });
    expect(result.decoded).toBe("hello");
    expect(result.byteLength).toBe(5);
  });

  it("decodes unpadded and URL-safe input", () => {
    expect(decodeBase64Text({ text: "aGVsbG8" }).decoded).toBe("hello");
    expect(decodeBase64Text({ text: "Pz4-" }).decoded).toBe("?>>");
    expect(decodeBase64Text({ text: "Pz4-", urlSafe: true }).decoded).toBe("?>>");
    expect(decodeBase64Text({ text: "77-_" }).decoded).toBe("\uffff");
  });

  it("round-trips unicode through encode and decode", () => {
    const encoded = encodeBase64Text({ text: "héllo wörld ✓" }).encoded;
    expect(decodeBase64Text({ text: encoded }).decoded).toBe("héllo wörld ✓");
  });

  it("returns errors instead of throwing", () => {
    expect(decodeBase64Text({}).error).toContain("text is required");
    expect(decodeBase64Text({ text: "not base64!!" }).error).toContain("not valid base64");
    // "/w==" is byte 0xFF, not valid UTF-8.
    expect(decodeBase64Text({ text: "/w==" }).error).toContain("Could not decode base64");
  });
});

describe("base64 tools", () => {
  it("declare read-only tools (decode output flagged untrusted)", async () => {
    const encode = base64EncodeTool();
    const decode = base64DecodeTool();
    expect(encode.name).toBe(ENCODE_BASE64_TOOL_NAME);
    expect(decode.name).toBe(DECODE_BASE64_TOOL_NAME);
    expect(encode.annotations.readOnlyHint).toBe(true);
    expect(decode.annotations.readOnlyHint).toBe(true);
    expect(decode.annotations.untrustedContentHint).toBe(true);

    const encoded = (await encode.execute({ text: "hello" })) as Base64EncodeResult;
    expect(encoded.encoded).toBe("aGVsbG8=");
    const decoded = (await decode.execute({ text: encoded.encoded })) as Base64DecodeResult;
    expect(decoded.decoded).toBe("hello");
  });
});
