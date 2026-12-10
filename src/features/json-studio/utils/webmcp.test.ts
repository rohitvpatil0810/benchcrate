import { describe, expect, it } from "vitest";
import {
  FORMAT_JSON_TOOL_NAME,
  formatJsonText,
  formatJsonTool,
  type FormatJsonResult,
} from "./webmcp";

describe("formatJsonText", () => {
  it("pretty-prints with two-space indent by default", () => {
    const result = formatJsonText({ text: '{"b":1,"a":[1,2]}' });
    expect(result.valid).toBe(true);
    expect(result.formatted).toBe('{\n  "b": 1,\n  "a": [\n    1,\n    2\n  ]\n}');
    expect(result.indent).toBe(2);
    expect(result.sortKeys).toBe(false);
  });

  it("supports four-space indent and recursive key sorting", () => {
    const result = formatJsonText({
      text: '{"z":{"b":1,"a":2},"a":[{"d":4,"c":3}]}',
      indent: 4,
      sortKeys: true,
    });
    expect(result.valid).toBe(true);
    expect(result.formatted).toBe(
      '{\n    "a": [\n        {\n            "c": 3,\n            "d": 4\n        }\n    ],\n    "z": {\n        "a": 2,\n        "b": 1\n    }\n}',
    );
  });

  it("handles scalar and array roots", () => {
    expect(formatJsonText({ text: "42" }).formatted).toBe("42");
    expect(formatJsonText({ text: '[1,{"a":true}]' }).valid).toBe(true);
    expect(formatJsonText({ text: '"hi"' }).formatted).toBe('"hi"');
  });

  it("returns actionable errors instead of throwing", () => {
    expect(formatJsonText({}).error).toContain("text is required");
    expect(formatJsonText({ text: "   " }).error).toContain("text is required");
    const invalid = formatJsonText({ text: "{not json" });
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toContain("Invalid JSON");
    expect(invalid.formatted).toBe("");
    expect(formatJsonText({ text: "{}", indent: 3 }).error).toContain("indent must be 2 or 4");
    expect(formatJsonText({ text: "{}", sortKeys: "yes" }).error).toContain(
      "sortKeys must be a boolean",
    );
  });
});

describe("formatJsonTool", () => {
  it("declares a read-only tool with a text input", async () => {
    const tool = formatJsonTool();
    expect(tool.name).toBe(FORMAT_JSON_TOOL_NAME);
    expect(tool.annotations.readOnlyHint).toBe(true);
    const schema = tool.inputSchema as {
      required: string[];
      properties: Record<string, { type: string }>;
    };
    expect(schema.required).toEqual(["text"]);
    expect(schema.properties.text.type).toBe("string");

    const result = (await tool.execute({ text: '{"a":1}' })) as FormatJsonResult;
    expect(result.valid).toBe(true);
    expect(result.formatted).toBe('{\n  "a": 1\n}');
  });
});
