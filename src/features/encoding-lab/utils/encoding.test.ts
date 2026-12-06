import { describe, expect, it } from "vitest";
import {
  base64ToText,
  binaryToText,
  bytesToBase64,
  hexToText,
  htmlDecode,
  htmlEncode,
  inspectUnicode,
  slugify,
  textToBinary,
  textToHex,
  transforms,
  urlDecode,
  urlEncode,
} from "./encoding";

describe("encoding lab", () => {
  it("round-trips Unicode through base64, hex and binary", () => {
    const s = "héllo ✓";
    expect(base64ToText(bytesToBase64(s))).toBe(s);
    expect(hexToText(textToHex(s))).toBe(s);
    expect(binaryToText(textToBinary(s))).toBe(s);
  });
  it("encodes URLs and HTML entities", () => {
    expect(urlEncode("a b&c")).toBe("a%20b%26c");
    expect(urlDecode("a%20b%26c")).toBe("a b&c");
    expect(htmlEncode('<a>&"')).toBe("&lt;a&gt;&amp;&quot;");
    expect(htmlDecode("&lt;a&gt;&#65;&#x42;")).toBe("<a>AB");
  });
  it("inspects unicode and transforms text", () => {
    const rows = inspectUnicode("A✓");
    expect(rows[0]).toMatchObject({ codePoint: "U+0041", decimal: 65 });
    expect(rows[1].codePoint).toBe("U+2713");
    expect(slugify("Héllo World!")).toBe("hello-world");
    expect(transforms["ROT13"]("hello")).toBe("uryyb");
    expect(transforms["camelCase"]("hello world")).toBe("helloWorld");
  });
  it("rejects malformed hex/binary", () => {
    expect(() => hexToText("abc")).toThrow();
    expect(() => binaryToText("102")).toThrow();
  });
});
