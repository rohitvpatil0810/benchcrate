import { describe, expect, it } from "vitest";
import {
  bytesToHex,
  hashText,
  hmacHex,
  newUuid,
  secureRandomBytes,
  timingSafeEqualHex,
  verifyHmac,
} from "./crypto";

describe("crypto lab", () => {
  it("hashes SHA-256 to the known digest of 'abc'", async () => {
    expect(await hashText("abc", "SHA-256")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect((await hashText("abc", "SHA-512")).length).toBe(128);
  });
  it("generates and verifies HMACs, rejecting tampered ones", async () => {
    const mac = await hmacHex("hello", "secret");
    expect(await verifyHmac("hello", "secret", mac)).toBe(true);
    expect(await verifyHmac("hello", "wrong", mac)).toBe(false);
    expect(timingSafeEqualHex(mac, mac.toUpperCase())).toBe(true);
    expect(timingSafeEqualHex(mac, `${mac}00`)).toBe(false);
  });
  it("makes UUIDv4s and bounded random bytes", () => {
    expect(newUuid()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(secureRandomBytes(16)).toHaveLength(16);
    expect(bytesToHex(new Uint8Array([0, 255]))).toBe("00ff");
    expect(() => secureRandomBytes(0)).toThrow();
  });
});
