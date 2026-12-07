import { describe, expect, it } from "vitest";
import {
  csvToJson,
  detectDelimiter,
  filterRows,
  jsonToCsv,
  parseCsv,
  sortRows,
  toCsv,
} from "./csv";

describe("csv parsing", () => {
  it("handles quoted delimiters, escaped quotes and embedded newlines", () => {
    const text = 'name,note\r\n"Ada, A.","said ""hi""\nthen left"\r\nBob,plain\r\n';
    const { table, error } = parseCsv(text, ",");
    expect(error).toBeUndefined();
    expect(table!.headers).toEqual(["name", "note"]);
    expect(table!.rows[0]).toEqual(["Ada, A.", 'said "hi"\nthen left']);
    expect(table!.rows[1]).toEqual(["Bob", "plain"]);
  });
  it("detects semicolon and tab delimiters", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2")).toBe("\t");
    expect(parseCsv("a;b\n1;2", "auto").table!.rows).toEqual([["1", "2"]]);
  });
  it("pads short rows and reports unterminated quotes", () => {
    expect(parseCsv("a,b,c\n1,2", ",").table!.rows).toEqual([["1", "2", ""]]);
    expect(parseCsv('a,b\n"oops,2', ",").error).toContain("Unterminated");
    expect(parseCsv("  ", ",").error).toContain("empty");
  });
  it("round-trips through toCsv quoting", () => {
    const table = {
      headers: ["a", "b"],
      rows: [
        ["x,y", 'he said "q"'],
        ["line1\nline2", ""],
      ],
    };
    const back = parseCsv(toCsv(table), ",");
    expect(back.table).toEqual(table);
  });
});

describe("csv conversion and ops", () => {
  it("converts to JSON with duplicate headers disambiguated", () => {
    const json = csvToJson({ headers: ["a", "a", ""], rows: [["1", "2", "3"]] });
    expect(json).toEqual([{ a: "1", a_2: "2", column_3: "3" }]);
  });
  it("converts JSON to CSV with union keys and nested values stringified", () => {
    const table = jsonToCsv([
      { a: 1, b: { x: 1 } },
      { a: 2, c: true },
    ]);
    expect(table.headers).toEqual(["a", "b", "c"]);
    expect(table.rows[0]).toEqual(["1", '{"x":1}', ""]);
    expect(() => jsonToCsv(42)).toThrow(/object/);
  });
  it("sorts numerically when values are numbers, and filters", () => {
    const rows = [["10"], ["2"], ["1"]];
    expect(sortRows(rows, 0, 1).map((r) => r[0])).toEqual(["1", "2", "10"]);
    expect(sortRows(rows, 0, -1).map((r) => r[0])).toEqual(["10", "2", "1"]);
    expect(
      filterRows(
        [
          ["Ada", "London"],
          ["Bob", "Paris"],
        ],
        "ada",
        1,
        "",
      ),
    ).toHaveLength(1);
    expect(
      filterRows(
        [
          ["Ada", "London"],
          ["Bob", "Paris"],
        ],
        "",
        1,
        "par",
      ),
    ).toHaveLength(1);
  });
});
