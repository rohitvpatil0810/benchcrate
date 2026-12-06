export interface TextStats {
  chars: number;
  charsNoSpaces: number;
  words: number;
  lines: number;
  sentences: number;
  bytes: number;
  readingMinutes: number;
}

export function textStats(s: string): TextStats {
  const words = s.trim() ? s.trim().split(/\s+/).length : 0;
  return {
    chars: s.length,
    charsNoSpaces: s.replace(/\s/g, "").length,
    words,
    lines: s ? s.split("\n").length : 0,
    sentences: (s.match(/[^.!?]+[.!?]+/g) ?? []).length,
    bytes: new TextEncoder().encode(s).length,
    readingMinutes: Math.max(1, Math.round(words / 200)),
  };
}

export interface DiffLine {
  type: "context" | "added" | "removed";
  text: string;
  aLine?: number;
  bLine?: number;
}

/** LCS line diff. Caller should cap input size. */
export function diffLines(aText: string, bText: string): DiffLine[] {
  const a = aText.split("\n");
  const b = bText.split("\n");
  const n = a.length,
    m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0,
    j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: "context", text: a[i], aLine: i + 1, bLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "removed", text: a[i], aLine: i + 1 });
      i++;
    } else {
      out.push({ type: "added", text: b[j], bLine: j + 1 });
      j++;
    }
  }
  while (i < n) out.push({ type: "removed", text: a[i++], aLine: i });
  while (j < m) out.push({ type: "added", text: b[j++], bLine: j });
  return out;
}

export const lineOps = {
  sortAsc: (s: string) =>
    s
      .split("\n")
      .sort((x, y) => x.localeCompare(y))
      .join("\n"),
  sortDesc: (s: string) =>
    s
      .split("\n")
      .sort((x, y) => y.localeCompare(x))
      .join("\n"),
  sortNatural: (s: string) =>
    s
      .split("\n")
      .sort((x, y) => x.localeCompare(y, undefined, { numeric: true }))
      .join("\n"),
  dedupe: (s: string) => [...new Set(s.split("\n"))].join("\n"),
  dedupeSorted: (s: string) => [...new Set(s.split("\n"))].sort().join("\n"),
  removeBlank: (s: string) =>
    s
      .split("\n")
      .filter((l) => l.trim() !== "")
      .join("\n"),
  trimLines: (s: string) =>
    s
      .split("\n")
      .map((l) => l.trim())
      .join("\n"),
  trimTrailing: (s: string) =>
    s
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""))
      .join("\n"),
  collapseSpaces: (s: string) =>
    s
      .split("\n")
      .map((l) => l.replace(/[ \t]+/g, " ").trim())
      .join("\n"),
  addLineNumbers: (s: string) => {
    const lines = s.split("\n");
    const w = String(lines.length).length;
    return lines.map((l, i) => `${String(i + 1).padStart(w, "0")}  ${l}`).join("\n");
  },
  removeLineNumbers: (s: string) =>
    s
      .split("\n")
      .map((l) => l.replace(/^\s*\d+\s\s?/, ""))
      .join("\n"),
  reverseLines: (s: string) => s.split("\n").reverse().join("\n"),
  reverseChars: (s: string) => [...s].reverse().join(""),
  uppercase: (s: string) => s.toUpperCase(),
  lowercase: (s: string) => s.toLowerCase(),
  titleCase: (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  camelCase: (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, c: string) => c.toUpperCase())
      .replace(/^./, (c) => c.toLowerCase()),
  snakeCase: (s: string) =>
    s
      .trim()
      .replace(/[\s-]+/g, "_")
      .replace(/([a-z])([A-Z])/g, "$1_$2")
      .toLowerCase(),
  kebabCase: (s: string) =>
    s
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/([a-z])([A-Z])/g, "$1-$2")
      .toLowerCase(),
};

export type LineOpName = keyof typeof lineOps;

export function findReplace(
  text: string,
  find: string,
  replacement: string,
  caseSensitive: boolean,
): string {
  if (!find) return text;
  if (caseSensitive) return text.split(find).join(replacement);
  const lower = text.toLowerCase();
  const needle = find.toLowerCase();
  let out = "";
  let i = lower.indexOf(needle);
  let pos = 0;
  while (i !== -1) {
    out += text.slice(pos, i) + replacement;
    pos = i + find.length;
    i = lower.indexOf(needle, pos);
  }
  return out + text.slice(pos);
}
