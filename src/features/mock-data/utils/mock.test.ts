import { describe, expect, it } from "vitest";
import {
  FIELD_PRESETS,
  SCHEMA_PRESETS,
  createRng,
  generateFromSchema,
  generateRecords,
  generateSchemaRecords,
  recordsToCsv,
  type MockField,
} from "./mock";

const fields: MockField[] = [
  { id: "1", name: "email", type: "email" },
  { id: "2", name: "id", type: "uuid" },
  { id: "3", name: "age", type: "integer", min: 18, max: 30 },
  { id: "4", name: "plan", type: "enum", optionsText: "free, pro, team" },
];

describe("mock data generator", () => {
  it("is deterministic per seed and varies with the seed", () => {
    const a = generateRecords(fields, 5, "benchcrate");
    const b = generateRecords(fields, 5, "benchcrate");
    const c = generateRecords(fields, 5, "other-seed");
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("generates well-formed emails, uuids, bounded integers and enum values", () => {
    const records = generateRecords(fields, 50, "seed-1");
    const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    for (const r of records) {
      expect(r.email as string).toMatch(emailRe);
      expect(r.id as string).toMatch(uuidRe);
      expect(r.age as number).toBeGreaterThanOrEqual(18);
      expect(r.age as number).toBeLessThanOrEqual(30);
      expect(["free", "pro", "team"]).toContain(r.plan);
    }
  });

  it("generates nested data from JSON schema with required fields present", () => {
    const schema = JSON.parse(SCHEMA_PRESETS["User (nested)"]) as unknown;
    const records = generateSchemaRecords(schema, 20, "s");
    for (const r of records as Array<Record<string, unknown>>) {
      expect(r.id).toBeTruthy();
      expect(r.email as string).toContain("@");
      if (r.purchases) expect(Array.isArray(r.purchases)).toBe(true);
    }
    expect(() => generateFromSchema({ type: "mystery" }, createRng("x"))).toThrow(/Unsupported/);
    expect(() => generateFromSchema("nope", createRng("x"))).toThrow(/Invalid schema/);
  });

  it("applies field presets and converts records to CSV", () => {
    const presetFields = FIELD_PRESETS.User.map((f, i) => ({ ...f, id: String(i) }));
    const records = generateRecords(presetFields, 3, "preset");
    expect(records[0]).toHaveProperty("name");
    const csv = recordsToCsv(records);
    expect(csv.split("\r\n")).toHaveLength(4);
    expect(csv).toContain("id,name,email");
    const quoted = recordsToCsv([{ a: 'x,"y"' }]);
    expect(quoted).toContain('"x,""y"""');
  });
});
