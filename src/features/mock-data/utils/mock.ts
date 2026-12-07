/**
 * Synthetic mock-data generation. All data is invented locally from word
 * lists — never real personal information. Generation is deterministic for
 * a given seed (FNV-1a hash -> mulberry32 PRNG).
 */

export type Rng = () => number;

export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createRng(seed: string): Rng {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const intBetween = (rng: Rng, min: number, max: number) =>
  Math.floor(rng() * (max - min + 1)) + min;

const FIRST = [
  "Ada",
  "Liam",
  "Priya",
  "Noah",
  "Mei",
  "Lucas",
  "Fatima",
  "Jonas",
  "Sofia",
  "Arjun",
  "Emma",
  "Kenji",
  "Aisha",
  "Mateo",
  "Ingrid",
  "Ravi",
  "Zoe",
  "Omar",
  "Lena",
  "Tomas",
  "Ivy",
  "Carlos",
  "Nina",
  "Elias",
];
const LAST = [
  "Smith",
  "Sharma",
  "Garcia",
  "Kim",
  "Novak",
  "Haddad",
  "Bergstrom",
  "Patel",
  "Müller",
  "Rossi",
  "Tanaka",
  "Novikova",
  "Ahmed",
  "Costa",
  "Lindqvist",
  "Okafor",
  "Dubois",
  "Kowalski",
  "Reyes",
  "Nair",
];
const DOMAINS = ["example.com", "example.org", "mail.test", "demo.dev", "sample.io"];
const STREETS = [
  "Maple Avenue",
  "Oak Street",
  "Cedar Lane",
  "River Road",
  "Hillcrest Drive",
  "Station Road",
  "Garden Close",
  "High Street",
];
const CITIES = [
  "London",
  "Austin",
  "Toronto",
  "Berlin",
  "Bengaluru",
  "Osaka",
  "Lisbon",
  "Nairobi",
  "Melbourne",
  "Chicago",
];
const COUNTRIES = [
  "United Kingdom",
  "United States",
  "Canada",
  "Germany",
  "India",
  "Japan",
  "Portugal",
  "Kenya",
  "Australia",
];
const WORDS = [
  "alpha",
  "bright",
  "cedar",
  "delta",
  "ember",
  "fjord",
  "granite",
  "harbor",
  "ion",
  "juniper",
  "keel",
  "lumen",
  "mesa",
  "nova",
  "onyx",
  "prairie",
  "quartz",
  "ridge",
  "sierra",
  "tundra",
  "umbra",
  "velvet",
  "willow",
  "xenon",
  "yonder",
  "zephyr",
];

export function fakeUuid(rng: Rng): string {
  const bytes = Array.from({ length: 16 }, () => Math.floor(rng() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = (n: number) => n.toString(16).padStart(2, "0");
  return [
    bytes.slice(0, 4).map(hex).join(""),
    bytes.slice(4, 6).map(hex).join(""),
    bytes.slice(6, 8).map(hex).join(""),
    bytes.slice(8, 10).map(hex).join(""),
    bytes.slice(10, 16).map(hex).join(""),
  ].join("-");
}

export type MockFieldType =
  | "name"
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "address"
  | "uuid"
  | "date"
  | "timestamp"
  | "integer"
  | "float"
  | "boolean"
  | "lorem"
  | "url"
  | "slug"
  | "enum"
  | "object"
  | "array";

export interface MockField {
  id: string;
  name: string;
  type: MockFieldType;
  min?: number;
  max?: number;
  optionsText?: string;
}

const words = (rng: Rng, n: number) => Array.from({ length: n }, () => pick(rng, WORDS)).join(" ");

export function generateValue(type: MockFieldType, rng: Rng, field: MockField): unknown {
  switch (type) {
    case "firstName":
      return pick(rng, FIRST);
    case "lastName":
      return pick(rng, LAST);
    case "name":
      return `${pick(rng, FIRST)} ${pick(rng, LAST)}`;
    case "email":
      return `${pick(rng, FIRST).toLowerCase()}.${pick(rng, LAST).toLowerCase()}${intBetween(rng, 1, 99)}@${pick(rng, DOMAINS)}`;
    case "phone":
      return `+1-${intBetween(rng, 200, 989)}-${intBetween(rng, 200, 989)}-${String(intBetween(rng, 0, 9999)).padStart(4, "0")}`;
    case "address":
      return {
        street: `${intBetween(rng, 1, 999)} ${pick(rng, STREETS)}`,
        city: pick(rng, CITIES),
        zip: String(intBetween(rng, 10000, 99999)),
        country: pick(rng, COUNTRIES),
      };
    case "uuid":
      return fakeUuid(rng);
    case "date": {
      const start = Date.UTC(2020, 0, 1);
      const ms = start + rng() * (Date.UTC(2026, 0, 1) - start);
      return new Date(ms).toISOString().slice(0, 10);
    }
    case "timestamp": {
      const start = Date.UTC(2020, 0, 1);
      const ms = start + rng() * (Date.UTC(2026, 0, 1) - start);
      return new Date(ms).toISOString();
    }
    case "integer": {
      const min = field.min ?? 0;
      const max = field.max ?? 100;
      return intBetween(rng, Math.min(min, max), Math.max(min, max));
    }
    case "float": {
      const min = field.min ?? 0;
      const max = field.max ?? 100;
      return Math.round((min + rng() * (max - min)) * 100) / 100;
    }
    case "boolean":
      return rng() < 0.5;
    case "lorem":
      return words(rng, intBetween(rng, 3, 9));
    case "url":
      return `https://example.com/${words(rng, intBetween(rng, 1, 3)).replace(/ /g, "-")}`;
    case "slug":
      return words(rng, intBetween(rng, 2, 4)).replace(/ /g, "-");
    case "enum": {
      const opts = (field.optionsText ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return opts.length ? pick(rng, opts) : "option";
    }
    case "object":
      return { id: fakeUuid(rng), label: words(rng, 2) };
    case "array":
      return Array.from({ length: intBetween(rng, 1, 4) }, () => pick(rng, WORDS));
  }
}

export function generateRecords(
  fields: MockField[],
  count: number,
  seed: string,
): Array<Record<string, unknown>> {
  const rng = createRng(seed);
  const seen = new Map<string, number>();
  const keys = fields.map((f) => {
    const base = f.name.trim() || "field";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}_${n}`;
  });
  return Array.from({ length: count }, () => {
    const rec: Record<string, unknown> = {};
    fields.forEach((f, i) => {
      rec[keys[i]] = generateValue(f.type, rng, f);
    });
    return rec;
  });
}

/* ----------------------------- JSON Schema ------------------------------ */

export function generateFromSchema(schema: unknown, rng: Rng, path = "$"): unknown {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    throw new Error(`Invalid schema at ${path}: expected an object.`);
  }
  const s = schema as Record<string, unknown>;
  if ("const" in s) return s.const;
  if (Array.isArray(s.enum) && s.enum.length) return pick(rng, s.enum as unknown[]);

  const type =
    typeof s.type === "string" ? s.type : s.properties ? "object" : s.items ? "array" : undefined;

  if (type === "object" || s.properties) {
    const props = (s.properties ?? {}) as Record<string, unknown>;
    const required = Array.isArray(s.required) ? (s.required as string[]) : [];
    const out: Record<string, unknown> = {};
    for (const [key, sub] of Object.entries(props)) {
      if (!required.includes(key) && rng() < 0.15) continue;
      out[key] = generateFromSchema(sub, rng, `${path}.${key}`);
    }
    return out;
  }
  if (type === "array") {
    const min = typeof s.minItems === "number" ? s.minItems : 1;
    const max = typeof s.maxItems === "number" ? Math.max(min, s.maxItems) : min + 2;
    return Array.from(
      { length: intBetween(rng, min, Math.max(min, Math.min(max, min + 5))) },
      (_, i) => generateFromSchema(s.items ?? { type: "string" }, rng, `${path}[${i}]`),
    );
  }
  if (type === "string") {
    const format = String(s.format ?? "");
    if (format === "email") return generateValue("email", rng, { id: "", name: "", type: "email" });
    if (format === "uuid") return fakeUuid(rng);
    if (format === "date-time")
      return generateValue("timestamp", rng, { id: "", name: "", type: "timestamp" });
    if (format === "date") return generateValue("date", rng, { id: "", name: "", type: "date" });
    if (format === "uri" || format === "url")
      return generateValue("url", rng, { id: "", name: "", type: "url" });
    if (format === "phone") return generateValue("phone", rng, { id: "", name: "", type: "phone" });
    return words(rng, intBetween(rng, 2, 6));
  }
  if (type === "integer") {
    const min = typeof s.minimum === "number" ? Math.ceil(s.minimum) : 0;
    const max = typeof s.maximum === "number" ? Math.floor(s.maximum) : min + 1000;
    return intBetween(rng, min, Math.max(min, max));
  }
  if (type === "number") {
    const min = typeof s.minimum === "number" ? s.minimum : 0;
    const max = typeof s.maximum === "number" ? s.maximum : min + 100;
    return Math.round((min + rng() * (max - min)) * 100) / 100;
  }
  if (type === "boolean") return rng() < 0.5;
  if (type === "null") return null;
  if (type === undefined) return words(rng, 3);
  throw new Error(`Unsupported schema type "${String(type)}" at ${path}.`);
}

export function generateSchemaRecords(schema: unknown, count: number, seed: string): unknown[] {
  return Array.from({ length: count }, (_, i) =>
    generateFromSchema(schema, createRng(`${seed}#${i}`)),
  );
}

/* --------------------------------- CSV ---------------------------------- */

export function recordsToCsv(records: Array<Record<string, unknown>>): string {
  if (!records.length) return "";
  const headers: string[] = [];
  for (const r of records)
    for (const k of Object.keys(r)) if (!headers.includes(k)) headers.push(k);
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const cell = (v: unknown) =>
    v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return [
    headers.map(esc).join(","),
    ...records.map((r) => headers.map((h) => esc(cell(r[h]))).join(",")),
  ].join("\r\n");
}

/* -------------------------------- presets ------------------------------- */

export type FieldPresetDef = Omit<MockField, "id">;

export const FIELD_PRESETS: Record<string, FieldPresetDef[]> = {
  User: [
    { name: "id", type: "uuid" },
    { name: "name", type: "name" },
    { name: "email", type: "email" },
    { name: "phone", type: "phone" },
    { name: "address", type: "object" },
    { name: "createdAt", type: "timestamp" },
    { name: "active", type: "boolean" },
  ],
  Product: [
    { name: "id", type: "uuid" },
    { name: "title", type: "lorem" },
    { name: "price", type: "float", min: 1, max: 999 },
    { name: "stock", type: "integer", min: 0, max: 500 },
    { name: "category", type: "enum", optionsText: "books, electronics, apparel, home" },
    { name: "tags", type: "array" },
  ],
  Order: [
    { name: "id", type: "uuid" },
    { name: "userId", type: "uuid" },
    { name: "total", type: "float", min: 5, max: 5000 },
    { name: "status", type: "enum", optionsText: "pending, paid, shipped, cancelled" },
    { name: "createdAt", type: "timestamp" },
  ],
  Transaction: [
    { name: "id", type: "uuid" },
    { name: "amount", type: "float", min: -1000, max: 1000 },
    { name: "currency", type: "enum", optionsText: "USD, EUR, INR, JPY" },
    { name: "type", type: "enum", optionsText: "purchase, refund, fee, payout" },
    { name: "updatedAt", type: "timestamp" },
  ],
};

export const SCHEMA_PRESETS: Record<string, string> = {
  "User (nested)": JSON.stringify(
    {
      type: "object",
      required: ["id", "name", "email"],
      properties: {
        id: { type: "string", format: "uuid" },
        name: { type: "string" },
        email: { type: "string", format: "email" },
        address: {
          type: "object",
          required: ["city"],
          properties: {
            city: { type: "string" },
            zip: { type: "string" },
          },
        },
        purchases: {
          type: "array",
          minItems: 0,
          maxItems: 4,
          items: {
            type: "object",
            required: ["total"],
            properties: {
              total: { type: "number", minimum: 1, maximum: 500 },
              qty: { type: "integer", minimum: 1, maximum: 10 },
            },
          },
        },
      },
    },
    null,
    2,
  ),
};
