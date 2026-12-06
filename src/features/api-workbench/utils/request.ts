import type { ApiRequestDraft, FormField, KvRow } from "../types/types";

export const emptyRow = (): KvRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  key: "",
  value: "",
  enabled: true,
});

/** Methods that may carry a body. The Fetch spec forbids a body on
 *  GET/HEAD (passing one throws), so the UI disables the Body tab for them
 *  and the sender never attaches one. OPTIONS may legally carry a body. */
export const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
export const methodCanHaveBody = (method: string): boolean => BODY_METHODS.has(method);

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

export const emptyFormField = (kind: FormField["kind"] = "text"): FormField => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  key: "",
  value: "",
  kind,
});

export const isMultipart = (draft: ApiRequestDraft): boolean =>
  draft.contentType === "multipart/form-data";
export const isUrlEncoded = (draft: ApiRequestDraft): boolean =>
  draft.contentType === "application/x-www-form-urlencoded";

const enabledFields = (draft: ApiRequestDraft): FormField[] =>
  (draft.formFields ?? []).filter((f) => f.key.trim());

/** Serialize form rows as application/x-www-form-urlencoded. */
export function buildUrlEncodedBody(draft: ApiRequestDraft, env: Record<string, string>): string {
  const params = new URLSearchParams();
  for (const f of enabledFields(draft))
    params.append(substituteEnv(f.key, env), substituteEnv(f.value, env));
  return params.toString();
}

/** Build a multipart FormData. File rows without a chosen file are skipped. */
export function buildFormData(draft: ApiRequestDraft, env: Record<string, string>): FormData {
  const form = new FormData();
  for (const f of enabledFields(draft)) {
    const key = substituteEnv(f.key, env);
    if (f.kind === "file") {
      if (f.file) form.append(key, f.file, f.file.name);
    } else {
      form.append(key, substituteEnv(f.value, env));
    }
  }
  return form;
}

/** The text body to send for non-multipart modes ("" when there is none). */
export function effectiveTextBody(draft: ApiRequestDraft, env: Record<string, string>): string {
  if (!methodCanHaveBody(draft.method)) return "";
  if (isMultipart(draft)) return "";
  if (isUrlEncoded(draft)) return buildUrlEncodedBody(draft, env);
  return draft.body.trim() ? substituteEnv(draft.body, env) : "";
}

export function headersToRecord(
  draft: ApiRequestDraft,
  env: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of enabledRows(draft.headers)) out[k] = substituteEnv(v, env);
  if (isMultipart(draft)) {
    // The browser must set Content-Type itself, with the multipart boundary.
    for (const k of Object.keys(out)) if (k.toLowerCase() === "content-type") delete out[k];
    return out;
  }
  if (
    effectiveTextBody(draft, env) &&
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
