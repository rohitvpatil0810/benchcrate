export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signatureBase64Url: string;
  signatureBytes: number;
  parts: number;
}

function base64UrlDecode(segment: string): string {
  const b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, "=");
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/** Decodes only — this never verifies the signature. */
export function decodeJwt(token: string): DecodedJwt {
  const trimmed = token.trim().replace(/^Bearer\s+/i, "");
  const parts = trimmed.split(".");
  if (parts.length !== 3)
    throw new Error(
      `A JWT has 3 dot-separated parts (header.payload.signature); found ${parts.length}.`,
    );
  const [h, p, s] = parts;
  if (!h || !p) throw new Error("Header and payload segments must not be empty.");
  let header: unknown, payload: unknown;
  try {
    header = JSON.parse(base64UrlDecode(h));
  } catch {
    throw new Error("Header is not valid base64url-encoded JSON.");
  }
  try {
    payload = JSON.parse(base64UrlDecode(p));
  } catch {
    throw new Error("Payload is not valid base64url-encoded JSON.");
  }
  if (!header || typeof header !== "object" || Array.isArray(header))
    throw new Error("Header must be a JSON object.");
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    throw new Error("Payload must be a JSON object.");
  const signatureBytes = (() => {
    try {
      return atob(
        s
          .replace(/-/g, "+")
          .replace(/_/g, "/")
          .padEnd(Math.ceil(s.length / 4) * 4, "="),
      ).length;
    } catch {
      return 0;
    }
  })();
  return {
    header: header as Record<string, unknown>,
    payload: payload as Record<string, unknown>,
    signatureBase64Url: s,
    signatureBytes,
    parts: 3,
  };
}

export const DATE_CLAIMS = ["exp", "iat", "nbf", "auth_time", "updated_at"] as const;

export function formatNumericDate(sec: number): string {
  return new Date(sec * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}
export function relativeFromNow(sec: number, nowMs: number = Date.now()): string {
  const diffSec = Math.round(sec - nowMs / 1000);
  const abs = Math.abs(diffSec);
  const unit =
    abs < 60
      ? `${abs}s`
      : abs < 3600
        ? `${Math.round(abs / 60)}m`
        : abs < 86400
          ? `${Math.round(abs / 3600)}h`
          : `${Math.round(abs / 86400)}d`;
  return diffSec >= 0 ? `in ${unit}` : `${unit} ago`;
}
export function claimStatus(
  payload: Record<string, unknown>,
  nowMs: number = Date.now(),
): { expired: boolean; notYetValid: boolean } {
  const now = nowMs / 1000;
  const exp = typeof payload.exp === "number" ? payload.exp : undefined;
  const nbf = typeof payload.nbf === "number" ? payload.nbf : undefined;
  return { expired: exp !== undefined && now >= exp, notYetValid: nbf !== undefined && now < nbf };
}

export const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

export const CLAIM_DESCRIPTIONS: Record<string, string> = {
  iss: "Issuer — who issued the token",
  sub: "Subject — who/what the token is about",
  aud: "Audience — intended recipient(s)",
  exp: "Expiration time (NumericDate, seconds)",
  nbf: "Not valid before (NumericDate)",
  iat: "Issued at (NumericDate)",
  jti: "JWT ID — unique identifier",
  alg: "Signing algorithm (header)",
  typ: "Token type (header)",
  kid: "Key ID (header) — hints which key signed it",
};
