import type { ApiRequestDraft, KvRow } from "../types/types";

export const emptyRow = (): KvRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  key: "",
  value: "",
  enabled: true,
});

export function enabledRows(rows: KvRow[]): Array<[string, string]> {
  return rows.filter((r) => r.enabled && r.key.trim()).map((r) => [r.key.trim(), r.value]);
}

/** Replace {{name}} placeholders from environment variables. */
export function substituteEnv(text: string, env: Record<string, string>): string {
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name: string) => env[name] ?? whole);
}

export function buildUrl(draft: ApiRequestDraft, env: Record<string, string>): string {
  const base = substituteEnv(draft.url.trim(), env);
  const params = enabledRows(draft.params).map(
    ([k, v]) => [substituteEnv(k, env), substituteEnv(v, env)] as [string, string],
  );
  if (!params.length) return base;
  const sep = base.includes("?") ? (base.endsWith("?") || base.endsWith("&") ? "" : "&") : "?";
  const qs = params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  return `${base}${sep}${qs}`;
}

export function headersToRecord(
  draft: ApiRequestDraft,
  env: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of enabledRows(draft.headers)) out[k] = substituteEnv(v, env);
  if (
    draft.body.trim() &&
    draft.contentType &&
    !Object.keys(out).some((k) => k.toLowerCase() === "content-type")
  ) {
    out["Content-Type"] = draft.contentType;
  }
  return out;
}

export function prettyBody(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export function statusClass(status: number): "ok" | "redirect" | "client" | "server" | "info" {
  if (status >= 500) return "server";
  if (status >= 400) return "client";
  if (status >= 300) return "redirect";
  if (status >= 200) return "ok";
  return "info";
}
