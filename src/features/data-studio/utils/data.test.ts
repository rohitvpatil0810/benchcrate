import { describe, expect, it } from "vitest";
import {
  SAMPLES,
  formatData,
  jsonToXml,
  minifyData,
  parseData,
  stringifyData,
  xmlToJson,
  parseXml,
} from "./data";

describe("data studio", () => {
  it("round-trips YAML <-> JSON", () => {
    const parsed = parseData("yaml", SAMPLES.yaml);
    expect(parsed.error).toBeUndefined();
    expect(parsed.value).toMatchObject({ name: "benchcrate", owner: { local: true } });
    const asJson = stringifyData("json", parsed.value);
    expect(JSON.parse(asJson).features).toEqual(["json", "api"]);
    const backToYaml = stringifyData("yaml", JSON.parse(asJson) as unknown);
    expect(parseData("yaml", backToYaml).value).toEqual(parsed.value);
  });

  it("converts TOML to JSON and back, keeping nested tables", () => {
    const parsed = parseData("toml", SAMPLES.toml);
    expect(parsed.error).toBeUndefined();
    expect(parsed.value).toMatchObject({ title: "Benchcrate", owner: { name: "dev" } });
    const toml = stringifyData("toml", parsed.value);
    expect(parseData("toml", toml).value).toEqual(parsed.value);
    expect(() => stringifyData("toml", [1, 2])).toThrow(/top-level table/);
    expect(() => stringifyData("toml", "str")).toThrow(/top-level table/);
  });

  it("reports YAML/TOML errors with messages instead of throwing", () => {
    const y = parseData("yaml", "a: [1,\n b: }");
    expect(y.error?.message).toBeTruthy();
    const t = parseData("toml", "a = = 1");
    expect(t.error?.message).toBeTruthy();
    expect(parseData("yaml", "  ").error?.message).toContain("empty");
  });

  it("formats and minifies XML, preserving the declaration", () => {
    const formatted = formatData("xml", SAMPLES.xml);
    expect(formatted).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(formatted).toContain("  <book");
    const min = minifyData("xml", SAMPLES.xml);
    expect(min).not.toContain("\n  <book");
    expect(minifyData("json", '{ "a" : 1 }')).toBe('{"a":1}');
    expect(() => minifyData("yaml", "a: 1")).toThrow(/no minified/);
  });

  it("maps XML to JSON with attributes, repeated tags and #text; and back", () => {
    const { doc, error } = parseXml(SAMPLES.xml);
    expect(error).toBeUndefined();
    const json = xmlToJson(doc!);
    const catalog = (json as { catalog: { book: unknown[] } }).catalog;
    expect(catalog.book).toHaveLength(2);
    expect(catalog.book[0]).toMatchObject({ "@id": "1", title: "Benchcrate Guide" });

    const xml = jsonToXml({ book: { "@id": "9", "#text": "hi <there>", tag: ["a", "b"] } }, "root");
    expect(xml).toContain('<book id="9">hi &lt;there&gt;');
    expect(xml).toContain("<tag>a</tag>");
    expect(() => jsonToXml({}, "1bad name")).toThrow(/Invalid XML root/);
  });

  it("rejects malformed XML with a readable error", () => {
    expect(parseXml("<a><b></a>").error?.message).toBeTruthy();
    expect(parseXml("not xml at all <").error).toBeTruthy();
  });
});
