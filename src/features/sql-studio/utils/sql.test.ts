import { describe, expect, it } from "vitest";
import { formatSql, isSqlKeyword, minifySql, tokenizeSql, validateSql } from "./sql";

const opts = {
  dialect: "postgresql" as const,
  tabWidth: 2,
  useTabs: false,
  keywordCase: "upper" as const,
  linesBetweenQueries: 1,
};

describe("sql studio", () => {
  it("formats with dialect keywords, indentation and case options", () => {
    const out = formatSql("select a, b from t where a = 1 and b is not null order by a", opts);
    expect(out).toContain("SELECT");
    expect(out).toContain("FROM");
    expect(out).toContain("WHERE");
    const lower = formatSql("SELECT a FROM t", { ...opts, keywordCase: "lower" });
    expect(lower).toContain("select");
    const mysql = formatSql("select `name` from `users` limit 1", { ...opts, dialect: "mysql" });
    expect(mysql).toContain("`name`");
  });

  it("minifies without merging tokens or touching string literals", () => {
    const min = minifySql(
      "SELECT  a,  'x  y -- not a comment'  FROM t -- trailing\nWHERE a = 1 - -1 /* block */ AND b = 2;",
    );
    expect(min).toContain("'x  y -- not a comment'");
    expect(min).not.toContain("trailing");
    expect(min).not.toContain("block */");
    expect(min).toContain("1 - - 1");
    expect(min).not.toContain("\n");
    expect(min).toContain("a=1");
  });

  it("validates structure with human-readable problems", () => {
    expect(validateSql("SELECT (a")).toContainEqual(expect.stringContaining("Unbalanced"));
    expect(validateSql("SELECT 'oops")).toContainEqual(
      expect.stringContaining("Unterminated string"),
    );
    expect(validateSql("SELECT /* never ends")).toContainEqual(
      expect.stringContaining("block comment"),
    );
    expect(validateSql("")).toEqual(["Query is empty."]);
    expect(validateSql("SELECT a FROM t")).toEqual([]);
  });

  it("tokenizes strings, comments, numbers and keywords", () => {
    const toks = tokenizeSql("SELECT 'it''s', 42 -- note\nFROM t");
    expect(toks.find((t) => t.kind === "string")?.text).toBe("'it''s'");
    expect(toks.some((t) => t.kind === "comment")).toBe(true);
    expect(toks.some((t) => t.kind === "number" && t.text === "42")).toBe(true);
    expect(isSqlKeyword("select")).toBe(true);
    expect(isSqlKeyword("customer_id")).toBe(false);
  });
});
