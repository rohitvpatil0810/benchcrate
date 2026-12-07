import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  Button,
  CopyButton,
  ErrorNotice,
  Field,
  IconButton,
  Input,
  Panel,
  Segmented,
  Select,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import { uid } from "@/storage/db";
import {
  FIELD_PRESETS,
  SCHEMA_PRESETS,
  generateRecords,
  generateSchemaRecords,
  recordsToCsv,
  type FieldPresetDef,
  type MockField,
  type MockFieldType,
} from "../utils/mock";

const FIELD_TYPES: Array<{ value: MockFieldType; label: string }> = [
  { value: "name", label: "Full name" },
  { value: "firstName", label: "First name" },
  { value: "lastName", label: "Last name" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "address", label: "Address" },
  { value: "uuid", label: "UUID" },
  { value: "date", label: "Date (YYYY-MM-DD)" },
  { value: "timestamp", label: "Timestamp (ISO)" },
  { value: "integer", label: "Integer" },
  { value: "float", label: "Decimal" },
  { value: "boolean", label: "Boolean" },
  { value: "lorem", label: "Lorem text" },
  { value: "url", label: "URL" },
  { value: "slug", label: "Slug" },
  { value: "enum", label: "Enum (pick)" },
  { value: "object", label: "Nested object" },
  { value: "array", label: "Array of words" },
];

const withIds = (defs: FieldPresetDef[]): MockField[] => defs.map((d) => ({ ...d, id: uid() }));

export function MockGenerator() {
  const toast = useToast();
  const [mode, setMode] = useState<"fields" | "schema">("fields");
  const [fields, setFields] = useState<MockField[]>(() => withIds(FIELD_PRESETS.User));
  const [schemaText, setSchemaText] = useState(SCHEMA_PRESETS["User (nested)"]);
  const [seed, setSeed] = useState("benchcrate");
  const [count, setCount] = useState(10);
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [nonce, setNonce] = useState(0);

  const { records, genError } = useMemo(() => {
    void nonce;
    try {
      const n = Math.min(1000, Math.max(1, Math.floor(count) || 1));
      const records =
        mode === "fields"
          ? generateRecords(fields, n, seed || "benchcrate")
          : (generateSchemaRecords(
              JSON.parse(schemaText) as unknown,
              n,
              seed || "benchcrate",
            ) as Array<Record<string, unknown>>);
      return { records, genError: "" };
    } catch (e) {
      return {
        records: [] as Array<Record<string, unknown>>,
        genError: e instanceof Error ? e.message : "Generation failed.",
      };
    }
  }, [mode, fields, schemaText, seed, count, nonce]);
  const error = genError;

  const output = useMemo(
    () => (format === "json" ? JSON.stringify(records, null, 2) : recordsToCsv(records)),
    [format, records],
  );

  const updateField = (id: string, patch: Partial<MockField>) =>
    setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-start gap-2">
        <span className="mt-5">
          <Segmented
            label="Generator mode"
            options={[
              { value: "fields", label: "Field builder" },
              { value: "schema", label: "JSON Schema" },
            ]}
            value={mode}
            onChange={setMode}
          />
        </span>
        <Field label="Seed" hint="Same seed + config = same data.">
          <Input
            aria-label="Random seed"
            className="w-40 font-mono"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
          />
        </Field>
        <Field label="Records (1–1000)">
          <Input
            type="number"
            min={1}
            max={1000}
            aria-label="Record count"
            className="w-28"
            value={count}
            onChange={(e) => setCount(Math.min(1000, Math.max(1, Number(e.target.value) || 1)))}
          />
        </Field>
        <span className="mt-5">
          <Segmented
            label="Output format"
            options={[
              { value: "json", label: "JSON" },
              { value: "csv", label: "CSV" },
            ]}
            value={format}
            onChange={setFormat}
          />
        </span>
        <span className="ml-auto mt-5 flex gap-1.5">
          <Button variant="primary" onClick={() => setNonce((n) => n + 1)}>
            Regenerate
          </Button>
          <Button
            variant="ghost"
            disabled={!output}
            onClick={() => {
              downloadText(
                `benchcrate-mock.${format}`,
                output,
                format === "json" ? "application/json" : "text/csv",
              );
              toast("Downloaded dataset.");
            }}
          >
            Download
          </Button>
          <CopyButton text={output} label="Copy output" />
        </span>
      </div>

      {error && <ErrorNotice message={error} />}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Panel
          title={mode === "fields" ? "Field definitions" : "JSON Schema"}
          actions={
            mode === "fields" ? (
              <span className="flex flex-wrap gap-1">
                {Object.keys(FIELD_PRESETS).map((name) => (
                  <Button
                    key={name}
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() => setFields(withIds(FIELD_PRESETS[name]))}
                  >
                    {name}
                  </Button>
                ))}
              </span>
            ) : (
              <span className="flex flex-wrap gap-1">
                {Object.keys(SCHEMA_PRESETS).map((name) => (
                  <Button
                    key={name}
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() => setSchemaText(SCHEMA_PRESETS[name])}
                  >
                    {name}
                  </Button>
                ))}
              </span>
            )
          }
        >
          {mode === "fields" ? (
            <div className="space-y-2">
              <div className="grid grid-cols-[1.1fr_1fr_1.4fr_2rem] gap-1.5 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
                <span>Field name</span>
                <span>Type</span>
                <span>Options</span>
                <span className="sr-only">Remove</span>
              </div>
              {fields.map((f) => (
                <div
                  key={f.id}
                  className="grid grid-cols-[1.1fr_1fr_1.4fr_2rem] items-center gap-1.5"
                >
                  <Input
                    aria-label="Field name"
                    className="font-mono"
                    value={f.name}
                    onChange={(e) => updateField(f.id, { name: e.target.value })}
                    placeholder="fieldName"
                  />
                  <Select
                    aria-label="Field type"
                    className="w-full"
                    value={f.type}
                    onChange={(e) => updateField(f.id, { type: e.target.value as MockFieldType })}
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                  {f.type === "enum" ? (
                    <Input
                      aria-label="Enum options, comma separated"
                      className="font-mono"
                      placeholder="a, b, c"
                      value={f.optionsText ?? ""}
                      onChange={(e) => updateField(f.id, { optionsText: e.target.value })}
                    />
                  ) : f.type === "integer" || f.type === "float" ? (
                    <span className="flex items-center gap-1">
                      <Input
                        type="number"
                        aria-label="Minimum"
                        className="w-full font-mono"
                        value={f.min ?? ""}
                        onChange={(e) => updateField(f.id, { min: Number(e.target.value) || 0 })}
                        placeholder="min"
                      />
                      <Input
                        type="number"
                        aria-label="Maximum"
                        className="w-full font-mono"
                        value={f.max ?? ""}
                        onChange={(e) => updateField(f.id, { max: Number(e.target.value) || 100 })}
                        placeholder="max"
                      />
                    </span>
                  ) : (
                    <span className="truncate text-xs text-zinc-400">
                      {FIELD_TYPES.find((t) => t.value === f.type)?.label}
                    </span>
                  )}
                  <IconButton
                    label="Remove field"
                    onClick={() => setFields(fields.filter((x) => x.id !== f.id))}
                  >
                    <X size={14} />
                  </IconButton>
                </div>
              ))}
              <Button
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => setFields([...fields, { id: uid(), name: "field", type: "lorem" }])}
              >
                <Plus size={13} aria-hidden /> Add field
              </Button>
              <p className="pt-1 text-xs leading-relaxed text-zinc-500">
                Presets: User, Product, Order, Transaction. <em>Address</em> and{" "}
                <em>Nested object</em> fields generate nested objects; use the Schema tab for deeper
                nesting.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <TextArea
                monospace
                aria-label="JSON schema"
                className="h-full min-h-64 resize-none"
                value={schemaText}
                onChange={(e) => setSchemaText(e.target.value)}
                spellCheck={false}
              />
              <p className="text-xs leading-relaxed text-zinc-500">
                Supported: object/properties/required, array/items/minItems/maxItems, string formats
                (email, uuid, date, date-time, uri, phone), integer/number bounds, boolean, enum,
                const. <code className="font-mono">pattern</code> and other keywords are ignored.
                Optional (non-required) properties appear ~85% of the time.
              </p>
            </div>
          )}
        </Panel>

        <Panel
          title={`Output — ${records.length} record${records.length === 1 ? "" : "s"}`}
          actions={<CopyButton text={output} label="Copy" />}
        >
          <TextArea
            monospace
            readOnly
            aria-label="Generated data"
            className="h-full min-h-64 resize-none bg-zinc-50 dark:bg-zinc-950/40"
            value={output}
            spellCheck={false}
            placeholder="Generated records appear here…"
          />
        </Panel>
      </div>

      <p className="text-xs text-zinc-500">
        All data is synthetic, generated locally from word lists — never real personal information,
        and never sent anywhere.
      </p>
    </div>
  );
}
