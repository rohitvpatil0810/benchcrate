export interface RegexMatch {
  full: string;
  index: number;
  groups: Array<string | undefined>;
  named: Record<string, string | undefined>;
  line: number;
  column: number;
}

export function compileRegex(pattern: string, flags: string): RegExp {
  return new RegExp(pattern, flags);
}

export function findMatches(
  pattern: string,
  flags: string,
  text: string,
): { matches: RegexMatch[]; error?: string } {
  let re: RegExp;
  try {
    re = compileRegex(pattern, flags.includes("g") ? flags : `${flags}g`);
  } catch (e) {
    return { matches: [], error: e instanceof Error ? e.message : "Invalid regular expression." };
  }
  const matches: RegexMatch[] = [];
  for (const m of text.matchAll(re)) {
    const before = text.slice(0, m.index);
    const lines = before.split("\n");
    matches.push({
      full: m[0],
      index: m.index,
      groups: [...m.slice(1)],
      named: { ...(m.groups ?? {}) },
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    });
    if (m[0] === "") break; // guard against zero-width infinite loops
    if (matches.length > 500) break;
  }
  return { matches };
}

export function replacementPreview(
  pattern: string,
  flags: string,
  text: string,
  replacement: string,
): { result: string; error?: string } {
  try {
    const re = compileRegex(pattern, flags.includes("g") ? flags : `${flags}g`);
    return { result: text.replace(re, replacement) };
  } catch (e) {
    return { result: text, error: e instanceof Error ? e.message : "Invalid regular expression." };
  }
}

/** Heuristic explainer: covers the tokens people actually paste in. */
export function explainRegex(pattern: string): Array<{ token: string; meaning: string }> {
  const out: Array<{ token: string; meaning: string }> = [];
  const known: Array<[RegExp, string]> = [
    [/^\d/, "a digit (0–9)"],
    [/^\D/, "a non-digit"],
    [/^\w/, "a word character (letter, digit, underscore)"],
    [/^\W/, "a non-word character"],
    [/^\s/, "whitespace (space, tab, newline)"],
    [/^\S/, "non-whitespace"],
    [/^\./, "any character except newline"],
    [/^\\b/, "word boundary"],
    [/^\^/, "start of string/line"],
    [/^\$/, "end of string/line"],
    [/^(?=\()|^(?=\?[:=!])/, "lookahead assertion (zero-width)"],
    [/^\[.*?\]/, "character class"],
    [/^\(.*?\)/, "capture group"],
    [/^\{[^}]*\}/, "quantifier {n} / {n,} / {n,m}"],
    [/^[*+?]/, "quantifier (* zero-or-more, + one-or-more, ? optional)"],
    [/^\|/, "alternation (OR)"],
    [/^\\./, "escaped literal character"],
  ];
  let i = 0;
  while (i < pattern.length) {
    const rest = pattern.slice(i);
    let matched = false;
    for (const [re, meaning] of known) {
      const m = re.exec(rest);
      if (m && m[0]) {
        out.push({ token: m[0], meaning });
        i += m[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out.push({ token: rest[0], meaning: `literal “${rest[0]}”` });
      i++;
    }
    if (out.length > 40) break;
  }
  return out;
}

export const FLAG_INFO: Array<{ flag: string; label: string }> = [
  { flag: "g", label: "global (all matches)" },
  { flag: "i", label: "case-insensitive" },
  { flag: "m", label: "multiline (^$ per line)" },
  { flag: "s", label: "dot matches newline" },
  { flag: "u", label: "Unicode" },
  { flag: "y", label: "sticky" },
];

export const EXAMPLES: Array<{ name: string; pattern: string; flags: string; test: string }> = [
  {
    name: "Email",
    pattern: String.raw`[\w.+-]+@[\w-]+\.[\w.-]+`,
    flags: "g",
    test: "Contact ana@example.com or bob@test.co.uk today.",
  },
  {
    name: "ISO date",
    pattern: String.raw`\b\d{4}-\d{2}-\d{2}\b`,
    flags: "g",
    test: "Shipped 2026-01-15, hotfix 2026-02-03.",
  },
  {
    name: "Hex color",
    pattern: String.raw`#[0-9a-fA-F]{3,8}\b`,
    flags: "g",
    test: "Use #2563eb and #fff, not #zzzz.",
  },
  {
    name: "Capture name=value",
    pattern: String.raw`(\w+)=("[^"]*"|\S+)`,
    flags: "g",
    test: 'mode=fast path="/tmp/a b" retries=3',
  },
  {
    name: "IPv4",
    pattern: String.raw`\b(?:\d{1,3}\.){3}\d{1,3}\b`,
    flags: "g",
    test: "Hosts: 192.168.1.1 and 10.0.0.255",
  },
];
