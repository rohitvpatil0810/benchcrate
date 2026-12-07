import {
  formatDialect,
  mysql,
  postgresql,
  sqlite,
  sql,
  transactsql,
  type DialectOptions,
} from "sql-formatter";

export type SqlDialect = "postgresql" | "mysql" | "sqlite" | "transactsql" | "standard";
export type KeywordCase = "upper" | "lower" | "preserve";

export interface SqlFormatOptions {
  dialect: SqlDialect;
  tabWidth: number;
  useTabs: boolean;
  keywordCase: KeywordCase;
  linesBetweenQueries: number;
}

const DIALECT_FORMATTERS: Record<SqlDialect, DialectOptions> = {
  postgresql,
  mysql,
  sqlite,
  transactsql,
  standard: sql,
};

export function formatSql(sql: string, opts: SqlFormatOptions): string {
  // Per-dialect imports let the bundler tree-shake the other ~15 dialects
  // bundled by the language-string entry point.
  return formatDialect(sql, {
    dialect: DIALECT_FORMATTERS[opts.dialect],
    tabWidth: opts.tabWidth,
    useTabs: opts.useTabs,
    keywordCase: opts.keywordCase,
    linesBetweenQueries: opts.linesBetweenQueries,
  });
}

/* ------------------------------ tokenizer ------------------------------ */

export type SqlTokenKind = "word" | "number" | "string" | "comment" | "symbol" | "whitespace";
export interface SqlToken {
  text: string;
  kind: SqlTokenKind;
}

export function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  let i = 0;
  const push = (text: string, kind: SqlTokenKind) => {
    if (text) tokens.push({ text, kind });
  };
  while (i < sql.length) {
    const c = sql[i];
    if (c === "-" && sql[i + 1] === "-") {
      const end = sql.indexOf("\n", i);
      const stop = end === -1 ? sql.length : end;
      push(sql.slice(i, stop), "comment");
      i = stop;
      continue;
    }
    if (c === "/" && sql[i + 1] === "*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      push(sql.slice(i, stop), "comment");
      i = stop;
      continue;
    }
    if (c === "'" || c === '"' || c === "`" || c === "[") {
      const close = c === "[" ? "]" : c;
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === close) {
          if (sql[j + 1] === close && close !== "]") {
            j += 2;
            continue;
          }
          if (close === "]") break;
          j++;
          break;
        }
        if (close === "'" && sql[j] === "\\") {
          j += 2;
          continue;
        }
        j++;
      }
      push(sql.slice(i, j), "string");
      i = j;
      continue;
    }
    if (/\s/.test(c)) {
      let j = i;
      while (j < sql.length && /\s/.test(sql[j])) j++;
      push(sql.slice(i, j), "whitespace");
      i = j;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < sql.length && /[0-9A-Za-z._]/.test(sql[j])) j++;
      push(sql.slice(i, j), "number");
      i = j;
      continue;
    }
    if (/[A-Za-z_@#$]/.test(c)) {
      let j = i;
      while (j < sql.length && /[\w$#]/.test(sql[j])) j++;
      push(sql.slice(i, j), "word");
      i = j;
      continue;
    }
    push(c, "symbol");
    i++;
  }
  return tokens;
}

/** Basic structural validation (not a full SQL parser): balanced parens and
 *  terminated strings/comments, reported as human-readable problems. */
export function validateSql(sql: string): string[] {
  if (!sql.trim()) return ["Query is empty."];
  const problems: string[] = [];
  let depth = 0;
  for (const t of tokenizeSql(sql)) {
    if (t.kind === "string") {
      const opener = t.text[0];
      const closer = opener === "[" ? "]" : opener;
      if (t.text.length < 2 || !t.text.endsWith(closer))
        problems.push(`Unterminated string starting with ${opener}.`);
    }
    if (t.kind === "comment" && t.text.startsWith("/*") && !t.text.endsWith("*/"))
      problems.push("Unterminated block comment.");
    if (t.kind === "symbol" && t.text === "(") depth++;
    if (t.kind === "symbol" && t.text === ")") {
      depth--;
      if (depth < 0) {
        problems.push("Unbalanced parentheses: unexpected closing ).");
        depth = 0;
      }
    }
  }
  if (depth > 0) problems.push(`Unbalanced parentheses: ${depth} unclosed (.`);
  return problems;
}

/**
 * Minify by removing comments and collapsing whitespace outside literals.
 * A space is kept between word-like tokens and around "-" so tokens can
 * never merge into a different token (e.g. `1 - -1` or a `--` comment).
 */
export function minifySql(sql: string): string {
  const toks = tokenizeSql(sql).filter((t) => t.kind !== "whitespace" && t.kind !== "comment");
  let out = "";
  let prev: SqlToken | undefined;
  for (const t of toks) {
    const wordish = (k: SqlTokenKind) => k === "word" || k === "number" || k === "string";
    const needSpace =
      prev &&
      ((wordish(prev.kind) && wordish(t.kind)) ||
        prev.text.endsWith("-") ||
        t.text.startsWith("-"));
    if (needSpace) out += " ";
    out += t.text;
    prev = t;
  }
  return out;
}

const KEYWORDS = new Set(
  "SELECT FROM WHERE GROUP BY HAVING ORDER LIMIT OFFSET FETCH ROWS ONLY JOIN LEFT RIGHT INNER OUTER FULL CROSS LATERAL ON AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS CASE WHEN THEN ELSE END AS DISTINCT UNION ALL INTERSECT EXCEPT INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE DROP ALTER ADD COLUMN PRIMARY KEY FOREIGN REFERENCES WITH RECURSIVE OVER PARTITION WINDOW RETURNING CONSTRAINT CHECK DEFAULT UNIQUE INDEX VIEW TRIGGER PROCEDURE FUNCTION BEGIN COMMIT ROLLBACK TRANSACTION GRANT REVOKE ASC DESC NULLS FIRST LAST CAST CONVERT COALESCE COUNT SUM AVG MIN MAX".split(
    /\s+/,
  ),
);

export function isSqlKeyword(word: string): boolean {
  return KEYWORDS.has(word.toUpperCase());
}

export const SAMPLE_SQL = `-- top customers this month
with recent as (
  select customer_id, sum(total) as spent
  from orders
  where created_at >= '2026-01-01' -- inclusive
  group by customer_id
)
select c.name, r.spent
from recent r
join customers c on c.id = r.customer_id
where r.spent > 1000
order by r.spent desc
limit 10;`;
