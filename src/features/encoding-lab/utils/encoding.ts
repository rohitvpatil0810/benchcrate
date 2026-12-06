const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

export function bytesToBase64(text: string): string {
  const bytes = enc.encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
export function base64ToText(b64: string): string {
  const bin = atob(b64.trim().replace(/\s/g, ""));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return dec.decode(bytes);
}
export const urlEncode = (s: string) => encodeURIComponent(s);
export const urlDecode = (s: string) => decodeURIComponent(s.trim());

export function htmlEncode(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
export function htmlDecode(s: string): string {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: "\u00a0",
  };
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const n = parseInt(body.slice(2), 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    if (body.startsWith("#")) {
      const n = parseInt(body.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return named[body] ?? whole;
  });
}

export function textToHex(s: string): string {
  return [...enc.encode(s)].map((b) => b.toString(16).padStart(2, "0")).join(" ");
}
export function hexToText(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length % 2) throw new Error("Hex input must have an even number of digits.");
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return dec.decode(bytes);
}
export function textToBinary(s: string): string {
  return [...enc.encode(s)].map((b) => b.toString(2).padStart(8, "0")).join(" ");
}
export function binaryToText(bin: string): string {
  const groups = bin.trim().split(/\s+/).filter(Boolean);
  if (groups.some((g) => !/^[01]{8}$/.test(g) && !/^[01]+$/.test(g)))
    throw new Error("Binary input must contain only 0 and 1.");
  const bits = groups.join("");
  if (bits.length % 8) throw new Error("Binary length must be a multiple of 8.");
  const bytes = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return dec.decode(bytes);
}

export interface UnicodeRow {
  char: string;
  codePoint: string;
  decimal: number;
  utf8Hex: string;
  escaped: string;
}
export function inspectUnicode(s: string): UnicodeRow[] {
  return [...s].map((char) => {
    const cp = char.codePointAt(0)!;
    return {
      char: char === " " ? "␣" : char,
      codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
      decimal: cp,
      utf8Hex: [...enc.encode(char)].map((b) => b.toString(16).padStart(2, "0")).join(" "),
      escaped: cp <= 0xffff ? `\\u${cp.toString(16).padStart(4, "0")}` : `\\u{${cp.toString(16)}}`,
    };
  });
}

export function slugify(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
export const transforms: Record<string, (s: string) => string> = {
  Uppercase: (s) => s.toUpperCase(),
  Lowercase: (s) => s.toLowerCase(),
  "Title Case": (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  camelCase: (s) =>
    slugify(s)
      .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
      .replace(/^-/, ""),
  snake_case: (s) => slugify(s).replace(/-/g, "_"),
  "kebab-case": slugify,
  "Reverse text": (s) => [...s].reverse().join(""),
  "Reverse lines": (s) => s.split("\n").reverse().join("\n"),
  "Trim lines": (s) =>
    s
      .split("\n")
      .map((l) => l.trim())
      .join("\n"),
  ROT13: (s) =>
    s.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
    }),
};
