/**
 * JSON -> model generation by schema inference. Array element shapes are
 * merged: a property missing from some elements becomes optional, a null
 * value makes the type nullable, conflicting primitive kinds become a
 * union (TS) / Object / interface{} / Any elsewhere. ISO-8601 datetime
 * strings become time types in Java/Go only; everything else stays string.
 */

type Kind = "string" | "integer" | "number" | "boolean" | "null" | "array" | "object";

interface PropInfo {
  node: SchemaNode;
  seen: number;
}

interface SchemaNode {
  kinds: Set<Kind>;
  props: Map<string, PropInfo>;
  item?: SchemaNode;
  samples: number;
}

const newNode = (): SchemaNode => ({ kinds: new Set(), props: new Map(), samples: 0 });

function classify(v: unknown): Kind {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  if (typeof v === "object") return "object";
  return typeof v as Kind;
}

function inferInto(node: SchemaNode, v: unknown): void {
  node.samples++;
  const kind = classify(v);
  node.kinds.add(kind);
  if (kind === "object") {
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      let prop = node.props.get(k);
      if (!prop) {
        prop = { node: newNode(), seen: 0 };
        node.props.set(k, prop);
      }
      prop.seen++;
      inferInto(prop.node, val);
    }
  } else if (kind === "array") {
    if (!node.item) node.item = newNode();
    for (const el of v as unknown[]) inferInto(node.item, el);
  }
}

export function inferSchema(value: unknown): SchemaNode {
  const root = newNode();
  inferInto(root, value);
  return root;
}

const isOptional = (node: SchemaNode, prop: PropInfo) => prop.seen < node.samples;
const isNullable = (node: SchemaNode) => node.kinds.has("null");
const nonNullKinds = (node: SchemaNode) => [...node.kinds].filter((k) => k !== "null");

const splitWords = (name: string): string[] =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);

const INITIALISMS = new Set(["id", "url", "http", "https", "json", "uuid", "api", "xml", "sql"]);

export function toPascal(name: string): string {
  const words = splitWords(name);
  const joined = words
    .map((w) =>
      INITIALISMS.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join("");
  const cleaned = joined.replace(/[^A-Za-z0-9]/g, "");
  return /^[0-9]/.test(cleaned) ? `N${cleaned}` : cleaned || "Root";
}
const toCamel = (name: string): string => {
  const words = splitWords(name);
  if (!words.length) return "value";
  const [first, ...rest] = words;
  const head = /^[A-Z0-9]+$/.test(first)
    ? first.toLowerCase()
    : first.charAt(0).toLowerCase() + first.slice(1);
  return (
    head +
    rest
      .map((w) =>
        INITIALISMS.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1),
      )
      .join("")
  );
};
const toSnake = (name: string): string =>
  splitWords(name)
    .map((w) => w.toLowerCase())
    .join("_") || "value";

const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const looksLikeDateTime = (node: SchemaNode, samples: string[]): boolean =>
  node.kinds.size === 1 &&
  node.kinds.has("string") &&
  samples.length > 0 &&
  samples.every((s) => ISO_DATETIME.test(s));
const looksLikeDate = (node: SchemaNode, samples: string[]): boolean =>
  node.kinds.size === 1 &&
  node.kinds.has("string") &&
  samples.length > 0 &&
  samples.every((s) => ISO_DATE.test(s));

interface Ctx {
  rootValue: unknown;
  usedNames: Map<string, number>;
  /** Extra declarations emitted before the main type (nested models). */
  decls: string[];
  indent: string;
}

const uniqueName = (ctx: Ctx, base: string): string => {
  const n = (ctx.usedNames.get(base) ?? 0) + 1;
  ctx.usedNames.set(base, n);
  return n === 1 ? base : `${base}${n}`;
};

/* ------------------------------ TypeScript ----------------------------- */

function tsType(node: SchemaNode, ctx: Ctx, hint: string, path: string[]): string {
  const kinds = nonNullKinds(node);
  const parts: string[] = [];
  for (const k of kinds) {
    if (k === "integer" || k === "number") parts.push("number");
    else if (k === "array") {
      const item = node.item ?? newNode();
      const inner = tsType(item, ctx, singular(hint), [...path, "[]"]);
      parts.push(inner.includes("|") ? `(${inner})[]` : `${inner}[]`);
    } else if (k === "object") {
      parts.push(tsObjectType(node, ctx, toPascal(hint)));
    } else parts.push(k);
  }
  let t = parts.length ? [...new Set(parts)].join(" | ") : "unknown";
  if (isNullable(node) && kinds.length) t += " | null";
  return t;
}

const singular = (name: string): string => {
  const p = toPascal(name);
  if (/ies$/i.test(p)) return `${p.slice(0, -3)}y`;
  if (/s$/i.test(p) && p.length > 1) return p.slice(0, -1);
  return p;
};

function tsObjectType(node: SchemaNode, ctx: Ctx, name: string): string {
  const typeName = uniqueName(ctx, name);
  const lines: string[] = [`export interface ${typeName} {`];
  for (const [prop, info] of node.props) {
    const opt = isOptional(node, info) ? "?" : "";
    const quoted = /^[A-Za-z_$][\w$]*$/.test(prop) ? prop : JSON.stringify(prop);
    lines.push(
      `${ctx.indent}${quoted}${opt}: ${tsType(info.node, ctx, `${typeName}${toPascal(prop)}`, [prop])};`,
    );
  }
  lines.push("}");
  ctx.decls.push(lines.join("\n"));
  return typeName;
}

export function generateTypeScript(rootName: string, value: unknown, indent = "  "): string {
  const ctx: Ctx = { rootValue: value, usedNames: new Map(), decls: [], indent };
  const node = inferSchema(value);
  const root = toPascal(rootName);
  let main: string;
  if (node.kinds.has("object") && nonNullKinds(node).length === 1) {
    tsObjectType(node, ctx, root);
    main = ctx.decls.join("\n\n");
  } else if (node.kinds.has("array") && nonNullKinds(node).length === 1) {
    main = `export type ${root} = ${tsType(node, ctx, root, [])};`;
    if (ctx.decls.length) main = `${ctx.decls.join("\n\n")}\n\n${main}`;
  } else {
    main = `export type ${root} = ${tsType(node, ctx, root, [])};`;
    if (ctx.decls.length) main = `${ctx.decls.join("\n\n")}\n\n${main}`;
  }
  return `${main}\n`;
}

/* -------------------------------- Java --------------------------------- */

const JAVA_KEYWORDS = new Set([
  "class",
  "new",
  "int",
  "long",
  "double",
  "boolean",
  "void",
  "public",
  "private",
  "static",
  "final",
  "return",
  "enum",
  "interface",
  "default",
  "package",
  "import",
  "this",
  "super",
  "null",
  "true",
  "false",
]);

function javaType(node: SchemaNode, ctx: Ctx, hint: string, path: string[]): string {
  const kinds = nonNullKinds(node);
  if (kinds.length !== 1) return "Object";
  const k = kinds[0];
  if (k === "array")
    return `List<${javaType(node.item ?? newNode(), ctx, singular(hint), [...path, "[]"])}>`;
  if (k === "object") return javaObjectType(node, ctx, toPascal(hint), path);
  if (k === "string") {
    const samples = collectStrings(ctx.rootValue, path);
    if (looksLikeDateTime(node, samples)) return "OffsetDateTime";
    if (looksLikeDate(node, samples)) return "LocalDate";
    return "String";
  }
  if (k === "integer") return "Long";
  if (k === "number") return "Double";
  return "Boolean";
}

function collectStrings(value: unknown, path: string[]): string[] {
  if (path.length === 0) return typeof value === "string" ? [value] : [];
  if (Array.isArray(value)) return value.flatMap((v) => collectStrings(v, path));
  if (value && typeof value === "object") {
    const v = (value as Record<string, unknown>)[path[0]];
    return v === undefined ? [] : collectStrings(v, path.slice(1));
  }
  return [];
}

function javaFieldName(prop: string): string {
  const c = toCamel(prop);
  return JAVA_KEYWORDS.has(c) ? `${c}Value` : c;
}

function javaObjectType(node: SchemaNode, ctx: Ctx, name: string, path: string[]): string {
  const typeName = uniqueName(ctx, name);
  const fields: Array<{ json: string; type: string; field: string }> = [];
  const nestedDeclsStart = ctx.decls.length;
  for (const [prop, info] of node.props) {
    fields.push({
      json: prop,
      type: javaType(info.node, ctx, `${typeName}${toPascal(prop)}`, [...path, prop]),
      field: javaFieldName(prop),
    });
  }
  const nested = ctx.decls.splice(nestedDeclsStart).join("\n\n");
  const ind = ctx.indent;
  const body = fields.map((f) => `${ind}private ${f.type} ${f.field};`).join("\n");
  const accessors = fields
    .map((f) => {
      const cap = f.field.charAt(0).toUpperCase() + f.field.slice(1);
      return [
        `${ind}public ${f.type} get${cap}() { return this.${f.field}; }`,
        `${ind}public void set${cap}(${f.type} ${f.field}) { this.${f.field} = ${f.field}; }`,
      ].join("\n");
    })
    .join("\n");
  const decl = [
    `public static class ${typeName} {`,
    body,
    accessors,
    nested
      ? `${ind}// Nested types\n${nested
          .split("\n")
          .map((l) => (l ? ind + l : l))
          .join("\n")}`
      : "",
    "}",
  ]
    .filter(Boolean)
    .join("\n");
  ctx.decls.push(decl);
  return typeName;
}

export function generateJava(rootName: string, value: unknown, indent = "    "): string {
  const ctx: Ctx = { rootValue: value, usedNames: new Map(), decls: [], indent };
  const node = inferSchema(value);
  const root = toPascal(rootName);
  const imports = new Set(["import java.util.List;"]);
  let main: string;
  if (node.kinds.has("object") && nonNullKinds(node).length === 1) {
    javaObjectType(node, ctx, root, []);
    main = ctx.decls.join("\n\n").replace("public static class", "public class");
    // nested classes inside keep "static", already correct
  } else {
    main = `public class ${root} {\n${indent}private Object value;\n}\n\n// Root JSON value is not an object; adjust this wrapper as needed.`;
  }
  const body = main;
  if (/OffsetDateTime/.test(body)) imports.add("import java.time.OffsetDateTime;");
  if (/LocalDate/.test(body)) imports.add("import java.time.LocalDate;");
  return `${[...imports].join("\n")}\n\n${body}\n`;
}

/* --------------------------------- Go ---------------------------------- */

function goType(
  node: SchemaNode,
  ctx: Ctx,
  hint: string,
  path: string[],
  optional: boolean,
): string {
  const kinds = nonNullKinds(node);
  let t: string;
  if (kinds.length !== 1) t = "interface{}";
  else {
    const k = kinds[0];
    if (k === "array")
      t = `[]${goType(node.item ?? newNode(), ctx, singular(hint), [...path, "[]"], false)}`;
    else if (k === "object") t = goObjectType(node, ctx, toPascal(hint), path);
    else if (k === "string") {
      const samples = collectStrings(ctx.rootValue, path);
      t = looksLikeDateTime(node, samples) ? "time.Time" : "string";
    } else if (k === "integer") t = "int64";
    else if (k === "number") t = "float64";
    else t = "bool";
  }
  return optional && !t.startsWith("[]") && !t.startsWith("map") ? `*${t}` : t;
}

function goObjectType(node: SchemaNode, ctx: Ctx, name: string, path: string[]): string {
  const typeName = uniqueName(ctx, name);
  const usedFields = new Set<string>();
  const lines: string[] = [`type ${typeName} struct {`];
  for (const [prop, info] of node.props) {
    let field = toPascal(prop);
    let n = 2;
    while (usedFields.has(field)) field = `${toPascal(prop)}${n++}`;
    usedFields.add(field);
    const optional = isOptional(node, info) || isNullable(info.node);
    const tag = optional ? `${prop},omitempty` : prop;
    lines.push(
      `\t${field} ${goType(info.node, ctx, `${typeName}${field}`, [...path, prop], optional)} \`json:"${tag}"\``,
    );
  }
  lines.push("}");
  ctx.decls.push(lines.join("\n"));
  return typeName;
}

export function generateGo(rootName: string, value: unknown): string {
  const ctx: Ctx = { rootValue: value, usedNames: new Map(), decls: [], indent: "\t" };
  const node = inferSchema(value);
  const root = toPascal(rootName);
  let main: string;
  if (node.kinds.has("object") && nonNullKinds(node).length === 1) {
    goObjectType(node, ctx, root, []);
    main = ctx.decls.join("\n\n");
  } else {
    main = `type ${root} ${goType(node, ctx, root, [], false)}`;
    if (ctx.decls.length) main = `${ctx.decls.join("\n\n")}\n\n${main}`;
  }
  const header = /time\.Time/.test(main) ? `import "time"\n\n` : "";
  return `${header}${main}\n`;
}

/* -------------------------------- Python -------------------------------- */

const PY_KEYWORDS = new Set([
  "class",
  "def",
  "return",
  "lambda",
  "import",
  "from",
  "global",
  "None",
  "True",
  "False",
  "and",
  "or",
  "not",
  "in",
  "is",
  "for",
  "while",
  "if",
  "else",
]);

function pyFieldName(prop: string): string {
  const snake = toSnake(prop);
  return PY_KEYWORDS.has(snake) || /^[0-9]/.test(snake) ? `${snake}_value` : snake;
}

function pyType(node: SchemaNode, ctx: Ctx, hint: string, path: string[]): string {
  const kinds = nonNullKinds(node);
  if (kinds.length !== 1) return "Any";
  const k = kinds[0];
  if (k === "array")
    return `List[${pyType(node.item ?? newNode(), ctx, singular(hint), [...path, "[]"])}]`;
  if (k === "object") return pyObjectType(node, ctx, toPascal(hint), path);
  if (k === "string") return "str";
  if (k === "integer") return "int";
  if (k === "number") return "float";
  return "bool";
}

function pyObjectType(node: SchemaNode, ctx: Ctx, name: string, path: string[]): string {
  const typeName = uniqueName(ctx, name);
  const start = ctx.decls.length;
  const fields: Array<{ name: string; type: string; optional: boolean }> = [];
  for (const [prop, info] of node.props) {
    const optional = isOptional(node, info) || isNullable(info.node);
    fields.push({
      name: pyFieldName(prop),
      type: pyType(info.node, ctx, `${typeName}${toPascal(prop)}`, [...path, prop]),
      optional,
    });
  }
  const nested = ctx.decls.splice(start).join("\n\n");
  const ordered = [...fields.filter((f) => !f.optional), ...fields.filter((f) => f.optional)];
  const body = ordered
    .map((f) =>
      f.optional ? `    ${f.name}: Optional[${f.type}] = None` : `    ${f.name}: ${f.type}`,
    )
    .join("\n");
  const decl = `${nested ? `${nested}\n\n` : ""}@dataclass\nclass ${typeName}:\n${body || "    pass"}`;
  ctx.decls.push(decl);
  return typeName;
}

export function generatePython(rootName: string, value: unknown): string {
  const ctx: Ctx = { rootValue: value, usedNames: new Map(), decls: [], indent: "    " };
  const node = inferSchema(value);
  const root = toPascal(rootName);
  let main: string;
  if (node.kinds.has("object") && nonNullKinds(node).length === 1) {
    pyObjectType(node, ctx, root, []);
    main = ctx.decls.join("\n\n");
  } else {
    main = `${root} = ${pyType(node, ctx, root, [])}`;
    if (ctx.decls.length) main = `${ctx.decls.join("\n\n")}\n\n${main}`;
  }
  return `from dataclasses import dataclass\nfrom typing import Any, Dict, List, Optional\n\n${main}\n`;
}

export type CodeTarget = "typescript" | "java" | "go" | "python";

export function generateCode(
  target: CodeTarget,
  rootName: string,
  value: unknown,
  indentUnit = "  ",
): string {
  switch (target) {
    case "typescript":
      return generateTypeScript(rootName, value, indentUnit);
    case "java":
      return generateJava(rootName, value, indentUnit === "    " ? "    " : "  ");
    case "go":
      return generateGo(rootName, value);
    case "python":
      return generatePython(rootName, value);
  }
}

export const CODE_EXT: Record<CodeTarget, string> = {
  typescript: "ts",
  java: "java",
  go: "go",
  python: "py",
};
