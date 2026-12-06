export type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

export interface ParseResult {
  ok: boolean;
  value?: JsonValue;
  error?: string;
}

export function parseJson(text: string): ParseResult {
  if (!text.trim()) return { ok: false, error: "Input is empty. Paste JSON or load the sample." };
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid JSON." };
  }
}

export function formatJson(value: JsonValue, indent: number | "\t"): string {
  return JSON.stringify(value, null, indent === 0 ? 2 : indent);
}
export function minifyJson(value: JsonValue): string {
  return JSON.stringify(value);
}

/** Minimal JSONPath: $.a.b, $.a[0], $.a[*], $.a.*, ..key (recursive descent). */
export function jsonPathQuery(root: JsonValue, query: string): JsonValue[] {
  if (!query.trim()) return [];
  const tokens: Array<string | number | "*"> = [];
  const q = query.trim();
  if (q !== "$" && !q.startsWith("$")) return [];
  let i = 1;
  while (i < q.length) {
    if (q.startsWith("..", i)) {
      const m = /^\.\.([A-Za-z_$][\w$-]*)/.exec(q.slice(i));
      if (!m) return [];
      tokens.push(`..${m[1]}`);
      i += m[0].length;
    } else if (q[i] === ".") {
      const m = /^\.([A-Za-z_$][\w$-]*|\*)/.exec(q.slice(i));
      if (!m) return [];
      tokens.push(m[1] === "*" ? "*" : m[1]);
      i += m[0].length;
    } else if (q[i] === "[") {
      const m = /^\[\s*(?:'([^']*)'|"([^"]*)"|(\d+)|(\*))\s*\]/.exec(q.slice(i));
      if (!m) return [];
      tokens.push(m[4] ? "*" : (m[1] ?? m[2] ?? Number(m[3])));
      i += m[0].length;
    } else return [];
  }
  let current: JsonValue[] = [root];
  for (const tok of tokens) {
    const next: JsonValue[] = [];
    for (const v of current) {
      if (typeof tok === "string" && tok.startsWith("..")) {
        collectKey(v, tok.slice(2), next);
      } else if (tok === "*") {
        if (Array.isArray(v)) next.push(...v);
        else if (v && typeof v === "object") next.push(...Object.values(v));
      } else if (typeof tok === "number") {
        if (Array.isArray(v) && tok < v.length) next.push(v[tok]);
      } else if (v && typeof v === "object" && !Array.isArray(v) && tok in v) {
        next.push(v[tok]);
      }
    }
    current = next;
  }
  return current;
}

function collectKey(v: JsonValue, key: string, out: JsonValue[]) {
  if (v && typeof v === "object") {
    if (!Array.isArray(v) && key in v) out.push(v[key]);
    for (const child of Object.values(v)) collectKey(child, key, out);
  }
}

export interface DiffEntry {
  path: string;
  type: "added" | "removed" | "changed";
  before?: JsonValue;
  after?: JsonValue;
}

export function diffJson(
  a: JsonValue,
  b: JsonValue,
  path = "$",
  out: DiffEntry[] = [],
): DiffEntry[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  const aObj = a !== null && typeof a === "object";
  const bObj = b !== null && typeof b === "object";
  if (!aObj || !bObj || Array.isArray(a) !== Array.isArray(b)) {
    out.push({ path, type: "changed", before: a, after: b });
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const len = Math.max(a.length, b.length);
    for (let idx = 0; idx < len; idx++) {
      const p = `${path}[${idx}]`;
      if (idx >= a.length) out.push({ path: p, type: "added", after: b[idx] });
      else if (idx >= b.length) out.push({ path: p, type: "removed", before: a[idx] });
      else diffJson(a[idx], b[idx], p, out);
    }
    return out;
  }
  const ao = a as Record<string, JsonValue>;
  const bo = b as Record<string, JsonValue>;
  for (const k of new Set([...Object.keys(ao), ...Object.keys(bo)])) {
    const p = `${path}.${k}`;
    if (!(k in ao)) out.push({ path: p, type: "added", after: bo[k] });
    else if (!(k in bo)) out.push({ path: p, type: "removed", before: ao[k] });
    else diffJson(ao[k], bo[k], p, out);
  }
  return out;
}

export const SAMPLE_JSON = `{
  "project": "benchcrate",
  "version": "0.1.0",
  "features": ["json", "api", "crypto"],
  "meta": { "local": true, "tags": ["devtools", "browser"] }
}`;
