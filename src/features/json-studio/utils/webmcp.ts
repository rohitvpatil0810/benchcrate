/** WebMCP tool for JSON Studio: parse and pretty-print JSON text.
 *  Reuses parseJson/formatJson from ./json so agents and the UI agree. */
import type { WebMcpToolDefinition } from "@/lib/webmcp";
import { formatJson, parseJson, type JsonValue } from "./json";

export const FORMAT_JSON_TOOL_NAME = "format_json";

export interface FormatJsonInput {
  text?: unknown;
  indent?: unknown;
  sortKeys?: unknown;
}

export interface FormatJsonResult {
  valid: boolean;
  formatted: string;
  indent: number;
  sortKeys: boolean;
  error?: string;
}

const MAX_TEXT_LENGTH = 200_000;

function sortJsonValue(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (value !== null && typeof value === "object") {
    const sorted: { [k: string]: JsonValue } = {};
    for (const key of Object.keys(value).sort()) {
      const child = value[key];
      if (child !== undefined) sorted[key] = sortJsonValue(child);
    }
    return sorted;
  }
  return value;
}

function errorResult(indent: number, sortKeys: boolean, message: string): FormatJsonResult {
  return { valid: false, formatted: "", indent, sortKeys, error: message };
}

export function formatJsonText(input: FormatJsonInput = {}): FormatJsonResult {
  const indent = input.indent === undefined ? 2 : input.indent;
  if (indent !== 2 && indent !== 4) {
    return errorResult(2, false, "indent must be 2 or 4 (spaces per level).");
  }
  const sortKeys = input.sortKeys === true;
  if (input.sortKeys !== undefined && typeof input.sortKeys !== "boolean") {
    return errorResult(indent, false, "sortKeys must be a boolean.");
  }
  if (typeof input.text !== "string" || !input.text.trim()) {
    return errorResult(indent, sortKeys, "text is required: provide the JSON document to format.");
  }
  if (input.text.length > MAX_TEXT_LENGTH) {
    return errorResult(
      indent,
      sortKeys,
      `text is too large (${input.text.length} characters, max ${MAX_TEXT_LENGTH}).`,
    );
  }
  const parsed = parseJson(input.text);
  if (!parsed.ok || parsed.value === undefined) {
    return errorResult(
      indent,
      sortKeys,
      `Invalid JSON: ${parsed.error ?? "could not parse."} Fix the syntax and retry.`,
    );
  }
  const value = sortKeys ? sortJsonValue(parsed.value) : parsed.value;
  return { valid: true, formatted: formatJson(value, indent), indent, sortKeys };
}

export function formatJsonTool(): WebMcpToolDefinition {
  return {
    name: FORMAT_JSON_TOOL_NAME,
    title: "Format JSON",
    description:
      "Parse JSON text and return it pretty-printed with 2 or 4 space indent, optionally with object keys sorted alphabetically. Returns a parse error message when the input is not valid JSON. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "The JSON document to format, as raw text.",
        },
        indent: {
          type: "integer",
          enum: [2, 4],
          default: 2,
          description: "Spaces per indent level (2 or 4, default 2).",
        },
        sortKeys: {
          type: "boolean",
          default: false,
          description: "Sort object keys alphabetically at every level (default false).",
        },
      },
      required: ["text"],
    },
    outputSchema: {
      type: "object",
      properties: {
        valid: { type: "boolean" },
        formatted: { type: "string", description: "Pretty-printed JSON, empty when invalid." },
        indent: { type: "integer" },
        sortKeys: { type: "boolean" },
        error: { type: "string" },
      },
      required: ["valid", "formatted", "indent", "sortKeys"],
    },
    annotations: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: false },
    execute: async (input) => formatJsonText(input ?? {}),
  };
}
