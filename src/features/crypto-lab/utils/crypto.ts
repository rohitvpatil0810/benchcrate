const encoder = new TextEncoder();

export type HashAlgo = "SHA-256" | "SHA-512";

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
export function secureRandomBytes(count: number): Uint8Array {
  if (count < 1 || count > 4096) throw new Error("Byte count must be between 1 and 4096.");
  return crypto.getRandomValues(new Uint8Array(count));
}
export function newUuid(): string {
  return crypto.randomUUID();
}
export async function hashText(text: string, algo: HashAlgo): Promise<string> {
  const digest = await crypto.subtle.digest(algo, encoder.encode(text));
  return bytesToHex(new Uint8Array(digest));
}
export async function hashBuffer(buffer: ArrayBuffer, algo: HashAlgo): Promise<string> {
  const digest = await crypto.subtle.digest(algo, buffer);
  return bytesToHex(new Uint8Array(digest));
}
export async function hmacHex(
  message: string,
  key: string,
  algo: HashAlgo = "SHA-256",
): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: algo },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
  return bytesToHex(new Uint8Array(sig));
}
/** Constant-time-ish comparison for hex digests of equal length. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
export async function verifyHmac(
  message: string,
  key: string,
  expectedHex: string,
  algo: HashAlgo = "SHA-256",
): Promise<boolean> {
  return timingSafeEqualHex(await hmacHex(message, key, algo), expectedHex);
}
