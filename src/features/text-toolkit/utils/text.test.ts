import { describe, expect, it } from "vitest";
import { diffLines, findReplace, lineOps, textStats } from "./text";

describe("text toolkit", () => {
  it("counts words, lines and falls back sanely on empty text", () => {
    expect(textStats("hello world\nagain.")).toMatchObject({ words: 3, lines: 2, chars: 19 });
    expect(textStats("").words).toBe(0);
  });
  it("diffs lines with context, additions and removals", () => {
    const d = diffLines("a\nb\nc", "a\nx\nc");
    expect(d.map((x) => `${x.type}:${x.text}`)).toEqual([
      "context:a",
      "removed:b",
      "added:x",
      "context:c",
    ]);
  });
  it("sorts, dedupes and numbers lines", () => {
    expect(lineOps.sortAsc("b\na")).toBe("a\nb");
    expect(lineOps.dedupe("a\na\nb")).toBe("a\nb");
    expect(lineOps.addLineNumbers("x\ny")).toBe("1  x\n2  y");
    expect(lineOps.removeLineNumbers("1  x\n2  y")).toBe("x\ny");
    expect(lineOps.collapseSpaces("a   b  ")).toBe("a b");
  });
  it("finds and replaces case-insensitively when asked", () => {
    expect(findReplace("Hello hello", "hello", "hi", false)).toBe("hi hi");
    expect(findReplace("Hello hello", "hello", "hi", true)).toBe("Hello hi");
  });
});
