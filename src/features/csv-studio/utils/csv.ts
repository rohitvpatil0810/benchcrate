export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export interface CsvParseResult {
  table?: CsvTable;
  error?: string;
  delimiter: string;
}

/** Detect the delimiter that splits the first non-empty lines most consistently. */
export function detectDelimiter(sample: string): string {
  const candidates = [",", ";", "\t", "|"];
  const lines = sample
    .split(/\r\n|\r|\n/)
    .filter((l) => l.trim())
    .slice(0, 10);
  let best = ",";
  let bestScore = -1;
  for (const cand of candidates) {
    const counts = lines.map((l) => countOutsideQuotes(l, cand));
    if (counts.every((c) => c === 0)) continue;
    const score = Math.min(...counts) * 10 - (Math.max(...counts) - Math.min(...counts));
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

function countOutsideQuotes(line: string, delim: string): number {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') i++;
        else inQuotes = false;
      }
    } else if (c === '"') inQuotes = true;
    else if (c === delim) count++;
  }
  return count;
}

/**
 * RFC4180-style parser: quoted fields, "" escapes, delimiters/quotes/newlines
 * inside quotes, CRLF or LF. Rows shorter than the header are padded with "",
 * longer rows are truncated — both reported via the returned `warnings` count
 * by caller-visible `error` only for the fatal unterminated-quote case.
 */
export function parseCsv(text: string, delimiter = ","): CsvParseResult {
  const delim = delimiter === "auto" ? detectDelimiter(text) : delimiter;
  if (!text.trim()) return { error: "Input is empty.", delimiter: delim };

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldStartedQuoted = false;

  const endField = () => {
    row.push(field);
    field = "";
    fieldStartedQuoted = false;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
      continue;
    }
    if (c === '"' && field === "" && !fieldStartedQuoted) {
      inQuotes = true;
      fieldStartedQuoted = true;
    } else if (c === delim) {
      endField();
    } else if (c === "\r") {
      if (text[i + 1] === "\n") i++;
      endRow();
    } else if (c === "\n") {
      endRow();
    } else {
      field += c;
    }
  }
  if (inQuotes)
    return {
      error: "Unterminated quoted field — a quote opened but never closed.",
      delimiter: delim,
    };
  if (field !== "" || row.length > 0) endRow();

  const nonEmpty = rows.filter((r) => r.length > 1 || (r[0] ?? "").trim() !== "");
  if (nonEmpty.length === 0) return { error: "No rows found.", delimiter: delim };

  const headers = nonEmpty[0];
  const width = headers.length;
  const body = nonEmpty.slice(1).map((r) => {
    const padded = r.slice(0, width);
    while (padded.length < width) padded.push("");
    return padded;
  });
  return { table: { headers, rows: body }, delimiter: delim };
}

const needsQuoting = (v: string, delim: string) =>
  v.includes(delim) || v.includes('"') || v.includes("\n") || v.includes("\r");

export function toCsv(table: CsvTable, delimiter = ","): string {
  const esc = (v: string) => (needsQuoting(v, delimiter) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [table.headers.map(esc).join(delimiter)];
  for (const row of table.rows) lines.push(row.map(esc).join(delimiter));
  return `${lines.join("\r\n")}\r\n`;
}

export function csvToJson(table: CsvTable): Array<Record<string, string>> {
  const keys = table.headers.map((h, i) => h || `column_${i + 1}`);
  const seen = new Map<string, number>();
  const uniqueKeys = keys.map((k) => {
    const n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    return n === 1 ? k : `${k}_${n}`;
  });
  return table.rows.map((row) => {
    const obj: Record<string, string> = {};
    uniqueKeys.forEach((k, i) => {
      obj[k] = row[i] ?? "";
    });
    return obj;
  });
}

export function jsonToCsv(data: unknown): CsvTable {
  const list = Array.isArray(data) ? data : [data];
  const headers: string[] = [];
  const isPlain = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  for (const item of list) {
    if (isPlain(item)) {
      for (const k of Object.keys(item)) if (!headers.includes(k)) headers.push(k);
    }
  }
  if (headers.length === 0)
    throw new Error("JSON must be an object or array of objects to convert to CSV.");
  const cell = (v: unknown): string => {
    if (v === null || v === undefined) return "";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  };
  const rows = list.map((item) => headers.map((h) => (isPlain(item) ? cell(item[h]) : "")));
  return { headers, rows };
}

export function sortRows(rows: string[][], col: number, dir: 1 | -1): string[][] {
  const cmp = (a: string, b: string): number => {
    const na = Number(a),
      nb = Number(b);
    if (a.trim() !== "" && b.trim() !== "" && Number.isFinite(na) && Number.isFinite(nb))
      return na - nb;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  };
  return [...rows].sort((x, y) => cmp(x[col] ?? "", y[col] ?? "") * dir);
}

export function filterRows(
  rows: string[][],
  query: string,
  col: number,
  colQuery: string,
): string[][] {
  const q = query.trim().toLowerCase();
  const cq = colQuery.trim().toLowerCase();
  return rows.filter((row) => {
    const matchesQ = !q || row.some((c) => c.toLowerCase().includes(q));
    const matchesC = !cq || (row[col] ?? "").toLowerCase().includes(cq);
    return matchesQ && matchesC;
  });
}
