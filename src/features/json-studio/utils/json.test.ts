import { describe, expect, it } from "vitest";
import { diffJson, formatJson, jsonPathQuery, minifyJson, parseJson } from "./json";

describe("json utils", () => {
  it("parses valid and rejects invalid JSON with a message", () => {
    expect(parseJson('{"a":1}').ok).toBe(true);
    const bad = parseJson("{nope");
    expect(bad.ok).toBe(false);
    expect(bad.error).toBeTruthy();
    expect(parseJson("").error).toContain("empty");
  });
  it("formats and minifies", () => {
    const v = parseJson('{"a":[1,2]}').value!;
    expect(formatJson(v, 2)).toContain("\n");
    expect(minifyJson(v)).toBe('{"a":[1,2]}');
  });
  it("queries JSONPath", () => {
    const v = parseJson('{"users":[{"name":"Ana"},{"name":"Bo"}],"meta":{"name":"x"}}').value!;
    expect(jsonPathQuery(v, "$.users[1].name")).toEqual(["Bo"]);
    expect(jsonPathQuery(v, "$.users[*].name")).toEqual(["Ana", "Bo"]);
    expect(jsonPathQuery(v, "$..name")).toEqual(["Ana", "Bo", "x"]);
    expect(jsonPathQuery(v, "nope")).toEqual([]);
  });
  it("diffs added / removed / changed", () => {
    const d = diffJson({ a: 1, b: 2 }, { a: 9, c: 3 });
    expect(d).toHaveLength(3);
    expect(d.find((x) => x.path === "$.a")?.type).toBe("changed");
    expect(d.find((x) => x.path === "$.b")?.type).toBe("removed");
    expect(d.find((x) => x.path === "$.c")?.type).toBe("added");
  });
});
