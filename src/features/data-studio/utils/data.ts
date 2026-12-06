import { parse as parseYamlText, stringify as stringifyYamlText } from "yaml";
import { parse as parseTomlText, stringify as stringifyTomlText } from "smol-toml";

export type DataFormat = "yaml" | "toml" | "xml" | "json";

export interface DataError {
  message: string;
  line?: number;
  column?: number;
}

export interface ParsedData {
  value?: unknown;
  error?: DataError;
}

const err = (e: unknown, fallback: string): DataError => {
  if (e && typeof e === "object") {
    const anyE = e as {
      message?: string;
      linePos?: Array<{ line: number; col: number }>;
      line?: number;
      column?: number;
    };
    const m = anyE.linePos?.[0];
    const msg = anyE.message ?? fallback;
    const lineCol = /line (\d+).*?col(?:umn)? (\d+)/i.exec(msg);
    return {
      message: msg.split("\n")[0],
      line: anyE.line ?? m?.line ?? (lineCol ? Number(lineCol[1]) : undefined),
      column: anyE.column ?? m?.col ?? (lineCol ? Number(lineCol[2]) : undefined),
    };
  }
  return { message: e instanceof Error ? e.message : fallback };
};

export function parseData(format: DataFormat, text: string): ParsedData {
  if (!text.trim()) return { error: { message: "Input is empty." } };
  try {
    switch (format) {
      case "yaml":
        return { value: parseYamlText(text) };
      case "toml":
        return { value: parseTomlText(text) };
      case "json":
        return { value: JSON.parse(text) as unknown };
      case "xml": {
        const doc = parseXml(text);
        if (doc.error) return { error: doc.error };
        return { value: xmlToJson(doc.doc!) };
      }
    }
  } catch (e) {
    return { error: err(e, `Invalid ${format.toUpperCase()}.`) };
  }
}

export function stringifyData(format: DataFormat, value: unknown, xmlRoot = "root"): string {
  switch (format) {
    case "yaml":
      return stringifyYamlText(value);
    case "json":
      return `${JSON.stringify(value, null, 2)}\n`;
    case "toml": {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error(
          "TOML needs a top-level table (object). The parsed value is not an object.",
        );
      }
      return stringifyTomlText(value as Parameters<typeof stringifyTomlText>[0]);
    }
    case "xml":
      return jsonToXml(value, xmlRoot || "root");
  }
}

/** Format a document in its own syntax. */
export function formatData(format: DataFormat, text: string): string {
  const parsed = parseData(format, text);
  if (parsed.error) throw Object.assign(new Error(parsed.error.message), parsed.error);
  if (format === "xml") return formatXmlText(text);
  return stringifyData(format, parsed.value, "root");
}

export function minifyData(format: DataFormat, text: string): string {
  const parsed = parseData(format, text);
  if (parsed.error) throw Object.assign(new Error(parsed.error.message), parsed.error);
  if (format === "json") return JSON.stringify(parsed.value);
  if (format === "xml") return minifyXmlText(text);
  throw new Error(
    `${format.toUpperCase()} has no minified form; minification applies to JSON and XML.`,
  );
}

/* ------------------------------- XML ---------------------------------- */

export interface XmlParse {
  doc?: XMLDocument;
  error?: DataError;
}

export function parseXml(text: string): XmlParse {
  if (!text.trim()) return { error: { message: "Input is empty." } };
  const doc = new DOMParser().parseFromString(text, "text/xml");
  const parserError = doc.getElementsByTagName("parsererror")[0];
  if (parserError)
    return { error: { message: parserError.textContent?.trim().split("\n")[0] ?? "Invalid XML." } };
  if (!doc.documentElement) return { error: { message: "XML document has no root element." } };
  return { doc };
}

const escapeXmlText = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeXmlAttr = (s: string) => escapeXmlText(s).replace(/"/g, "&quot;");

function formatElement(el: Element, depth: number): string {
  const pad = "  ".repeat(depth);
  const attrs = [...el.attributes].map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`).join("");
  const childEls = [...el.children];
  const textParts = [...el.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE)
    .map((n) => (n.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean);

  if (childEls.length === 0) {
    return `${pad}<${el.tagName}${attrs}>${escapeXmlText(textParts.join(" "))}</${el.tagName}>`;
  }
  const childText = childEls.map((c) => formatElement(c, depth + 1)).join("\n");
  const mixed = textParts.length
    ? `\n${"  ".repeat(depth + 1)}${escapeXmlText(textParts.join(" "))}`
    : "";
  return `${pad}<${el.tagName}${attrs}>${mixed}\n${childText}\n${pad}</${el.tagName}>`;
}

/** Pretty-print XML. Whitespace-only text is dropped; meaningful text is
 *  collapsed and, for mixed content, emitted as its own indented line
 *  (position relative to elements is not preserved — see limitations). */
export function formatXmlText(text: string): string {
  const { doc, error } = parseXml(text);
  if (error) throw Object.assign(new Error(error.message), error);
  const decl = /^\s*<\?xml[^>]*\?>/.exec(text)?.[0].trim();
  const body = formatElement(doc!.documentElement, 0);
  return decl ? `${decl}\n${body}\n` : `${body}\n`;
}

export function minifyXmlText(text: string): string {
  const { doc, error } = parseXml(text);
  if (error) throw Object.assign(new Error(error.message), error);
  const decl = /^\s*<\?xml[^>]*\?>/.exec(text)?.[0].trim();
  const walk = (node: Node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE && !(child.textContent ?? "").trim()) child.remove();
      else walk(child);
    });
  };
  walk(doc!.documentElement);
  const body = new XMLSerializer().serializeToString(doc!.documentElement);
  return decl ? `${decl}${body}` : body;
}

/**
 * XML -> JSON mapping (documented, lossless for common cases):
 * attributes become "@name", repeated child tags become arrays, an element
 * with only text becomes that text, mixed text becomes "#text".
 * Namespace prefixes in tag/attribute names are kept verbatim (e.g. "ns:x").
 */
export function xmlToJson(doc: XMLDocument): Record<string, unknown> {
  const root = doc.documentElement;
  return { [root.tagName]: elementToValue(root) };
}

function elementToValue(el: Element): unknown {
  const obj: Record<string, unknown> = {};
  for (const attr of [...el.attributes]) obj[`@${attr.name}`] = attr.value;

  const elementChildren = [...el.children];
  const textParts = [...el.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE)
    .map((n) => (n.textContent ?? "").trim())
    .filter(Boolean);

  if (elementChildren.length === 0) {
    const text = textParts.join(" ");
    if (Object.keys(obj).length === 0) return text;
    if (text) obj["#text"] = text;
    return obj;
  }
  for (const child of elementChildren) {
    const val = elementToValue(child);
    const key = child.tagName;
    if (key in obj) {
      const prev = obj[key];
      obj[key] = Array.isArray(prev) ? [...prev, val] : [prev, val];
    } else {
      obj[key] = val;
    }
  }
  if (textParts.length) obj["#text"] = textParts.join(" ");
  return obj;
}

function valueToXml(name: string, value: unknown, depth: number): string {
  const pad = "  ".repeat(depth);
  if (value === null || value === undefined) return `${pad}<${name}/>`;
  if (typeof value !== "object") return `${pad}<${name}>${escapeXmlText(String(value))}</${name}>`;
  if (Array.isArray(value)) return value.map((v) => valueToXml(name, v, depth)).join("\n");

  const rec = value as Record<string, unknown>;
  const attrs = Object.entries(rec)
    .filter(([k]) => k.startsWith("@"))
    .map(([k, v]) => ` ${k.slice(1)}="${escapeXmlAttr(String(v))}"`)
    .join("");
  const text = rec["#text"] !== undefined ? escapeXmlText(String(rec["#text"])) : "";
  const childKeys = Object.keys(rec).filter((k) => !k.startsWith("@") && k !== "#text");

  if (childKeys.length === 0) {
    return text ? `${pad}<${name}${attrs}>${text}</${name}>` : `${pad}<${name}${attrs}/>`;
  }
  const inner = childKeys.map((k) => valueToXml(k, rec[k], depth + 1)).join("\n");
  return `${pad}<${name}${attrs}>${text}\n${inner}\n${pad}</${name}>`;
}

/** JSON -> XML using the inverse of the xmlToJson mapping. */
export function jsonToXml(value: unknown, rootName: string): string {
  if (!/^[A-Za-z_][\w.-]*$/.test(rootName))
    throw new Error(`Invalid XML root element name "${rootName}".`);
  return `${valueToXml(rootName, value, 0)}\n`;
}

export const SAMPLES: Record<DataFormat, string> = {
  yaml: `name: benchcrate
version: 1
features:
  - json
  - api
owner:
  name: dev
  local: true
`,
  toml: `title = "Benchcrate"
count = 3

[owner]
name = "dev"
local = true

tags = ["json", "api"]
`,
  xml: `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="1">
    <title>Benchcrate Guide</title>
    <available>true</available>
  </book>
  <book id="2">
    <title>Local Tools</title>
  </book>
</catalog>
`,
  json: `{
  "name": "benchcrate",
  "features": ["json", "api"],
  "owner": { "local": true }
}
`,
};
