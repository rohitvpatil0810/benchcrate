import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  Field,
  Input,
  Panel,
  Segmented,
  Select,
} from "@/components/common/ui";
import {
  COMMON_ZONES,
  PRESETS,
  cronWarnings,
  describeCron,
  describeField,
  formatInZone,
  nextRuns,
  parseCron,
} from "../utils/cron";

type Mode = "every" | "step" | "at" | "range";
interface FieldUi {
  mode: Mode;
  step: number;
  at: string;
  from: number;
  to: number;
  rangeStep: number;
}

interface FieldDef {
  key: "minute" | "hour" | "dom" | "month" | "dow";
  label: string;
  unit: string;
  min: number;
  max: number;
  placeholder: string;
}

const FIELDS: FieldDef[] = [
  { key: "minute", label: "Minute", unit: "minute", min: 0, max: 59, placeholder: "0, 15, 30" },
  { key: "hour", label: "Hour", unit: "hour", min: 0, max: 23, placeholder: "9, 17" },
  { key: "dom", label: "Day of month", unit: "day", min: 1, max: 31, placeholder: "1, 15" },
  { key: "month", label: "Month", unit: "month", min: 1, max: 12, placeholder: "1, 6 or jan, jun" },
  {
    key: "dow",
    label: "Day of week",
    unit: "weekday",
    min: 0,
    max: 6,
    placeholder: "1-5 or mon-fri",
  },
];

const defaultField = (def: FieldDef): FieldUi => ({
  mode: "every",
  step: 1,
  at: "",
  from: def.min,
  to: def.max,
  rangeStep: 1,
});

function tokenOf(f: FieldUi): string {
  switch (f.mode) {
    case "every":
      return "*";
    case "step":
      return `*/${Math.max(1, f.step || 1)}`;
    case "at":
      return f.at.trim().replace(/\s+/g, "") || "*";
    case "range":
      return f.rangeStep > 1 ? `${f.from}-${f.to}/${f.rangeStep}` : `${f.from}-${f.to}`;
  }
}

function specFromToken(raw: string, def: FieldDef): FieldUi {
  const base = defaultField(def);
  if (raw === "*") return base;
  if (raw.startsWith("*/")) return { ...base, mode: "step", step: Number(raw.slice(2)) || 1 };
  if (raw.includes(",") && !/^\d+-\d+/.test(raw.split(",")[0]))
    return { ...base, mode: "at", at: raw };
  const rangeMatch = /^(\d+)-(\d+)(?:\/(\d+))?$/.exec(raw);
  if (rangeMatch) {
    return {
      ...base,
      mode: "range",
      from: Number(rangeMatch[1]),
      to: Number(rangeMatch[2]),
      rangeStep: rangeMatch[3] ? Number(rangeMatch[3]) : 1,
    };
  }
  return { ...base, mode: "at", at: raw };
}

function specsFromExpression(expr: string): FieldUi[] | null {
  const parts = expr.trim().split(/\s+/).filter(Boolean);
  if (parts.length !== 5) return null;
  return parts.map((p, i) => specFromToken(p, FIELDS[i]));
}

function FieldEditor({
  def,
  spec,
  onChange,
}: {
  def: FieldDef;
  spec: FieldUi;
  onChange: (f: FieldUi) => void;
}) {
  const num = (v: string) => Number(v) || 0;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800">
      <span className="w-28 shrink-0 text-[13px] font-medium">{def.label}</span>
      <Segmented
        label={`${def.label} schedule mode`}
        options={[
          { value: "every", label: "Every" },
          { value: "step", label: "Step" },
          { value: "at", label: "List" },
          { value: "range", label: "Range" },
        ]}
        value={spec.mode}
        onChange={(mode) => onChange({ ...spec, mode })}
      />
      {spec.mode === "every" && <span className="text-sm text-zinc-500">every {def.unit}</span>}
      {spec.mode === "step" && (
        <span className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
          every
          <Input
            type="number"
            min={1}
            max={def.max}
            aria-label={`${def.label} step`}
            className="w-16"
            value={spec.step}
            onChange={(e) => onChange({ ...spec, step: num(e.target.value) })}
          />
          {def.unit}(s), starting at {def.min}
        </span>
      )}
      {spec.mode === "at" && (
        <span className="flex min-w-52 flex-1 items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
          at
          <Input
            aria-label={`${def.label} values`}
            className="max-w-64 flex-1 font-mono"
            placeholder={def.placeholder}
            value={spec.at}
            onChange={(e) => onChange({ ...spec, at: e.target.value })}
          />
          <span className="shrink-0 text-xs text-zinc-400">
            {def.min}–{def.max}
          </span>
        </span>
      )}
      {spec.mode === "range" && (
        <span className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
          <Input
            type="number"
            min={def.min}
            max={def.max}
            aria-label={`${def.label} range from`}
            className="w-16"
            value={spec.from}
            onChange={(e) => onChange({ ...spec, from: num(e.target.value) })}
          />
          to
          <Input
            type="number"
            min={def.min}
            max={def.max}
            aria-label={`${def.label} range to`}
            className="w-16"
            value={spec.to}
            onChange={(e) => onChange({ ...spec, to: num(e.target.value) })}
          />
          every
          <Input
            type="number"
            min={1}
            max={def.max}
            aria-label={`${def.label} range step`}
            className="w-16"
            value={spec.rangeStep}
            onChange={(e) => onChange({ ...spec, rangeStep: num(e.target.value) })}
          />
        </span>
      )}
    </div>
  );
}

export function CronBuilder() {
  const [expr, setExpr] = useState("0 9 * * 1-5");
  const [specs, setSpecs] = useState<FieldUi[]>(
    () => specsFromExpression("0 9 * * 1-5") ?? FIELDS.map(defaultField),
  );
  const [zone, setZone] = useState("local");
  const [tick, setTick] = useState(0);

  const localZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const effectiveZone = zone === "local" ? localZone : zone;

  const parsed = useMemo(() => parseCron(expr), [expr]);
  const warnings = useMemo(() => (parsed.parsed ? cronWarnings(parsed.parsed) : []), [parsed]);
  const runs = useMemo(
    () => (parsed.parsed ? nextRuns(expr, new Date(), 5, effectiveZone) : []),
    // tick refreshes "from now" on demand
    [expr, effectiveZone, tick], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const applySpecs = (next: FieldUi[]) => {
    setSpecs(next);
    setExpr(next.map(tokenOf).join(" "));
  };
  const onExprChange = (v: string) => {
    setExpr(v);
    const s = specsFromExpression(v);
    if (s) setSpecs(s);
  };
  const applyPreset = (e: string) => {
    setExpr(e);
    const s = specsFromExpression(e);
    if (s) setSpecs(s);
  };

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto flex max-w-4xl flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
            Presets
          </span>
          {PRESETS.map((p) => (
            <Button
              key={p.name}
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => applyPreset(p.expression)}
            >
              {p.name}
            </Button>
          ))}
        </div>

        <Panel title="Schedule" actions={<CopyButton text={expr} label="Copy expression" />}>
          <div className="space-y-3">
            <Field
              label="Cron expression"
              hint="Five fields: minute · hour · day of month · month · day of week (0 and 7 = Sunday). Aliases like @daily also parse."
              error={parsed.error}
            >
              <Input
                aria-label="Cron expression"
                className="font-mono"
                value={expr}
                onChange={(e) => onExprChange(e.target.value)}
                spellCheck={false}
              />
            </Field>
            {parsed.parsed && (
              <p role="status" className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
                {describeCron(expr)}
              </p>
            )}
            {warnings.map((w) => (
              <p
                key={w}
                role="alert"
                className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
              >
                {w}
              </p>
            ))}
            <div>
              {FIELDS.map((def, i) => (
                <FieldEditor
                  key={def.key}
                  def={def}
                  spec={specs[i]}
                  onChange={(f) => applySpecs(specs.map((s, j) => (j === i ? f : s)))}
                />
              ))}
            </div>
            <p className="text-xs leading-relaxed text-zinc-500">
              If both day-of-month and day-of-week are restricted, a day matches when{" "}
              <em>either</em> matches (classic cron rule). Times are calculated in the selected
              timezone; servers usually run UTC — check yours before deploying.
            </p>
          </div>
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title="Next executions"
            actions={
              <>
                <Select
                  aria-label="Timezone"
                  className="w-48"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                >
                  <option value="local">Local ({localZone})</option>
                  {COMMON_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setTick((t) => t + 1)}
                >
                  <RefreshCw size={13} aria-hidden /> Now
                </Button>
              </>
            }
          >
            {parsed.error ? (
              <EmptyState title="Invalid expression" hint={parsed.error} />
            ) : runs.length === 0 ? (
              <EmptyState
                title="No upcoming runs"
                hint="This schedule may never fire — check the warnings above (also searching 4 years ahead)."
              />
            ) : (
              <ol className="space-y-1 font-mono text-[13px]">
                {runs.map((d, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-2 rounded border border-zinc-100 px-2 py-1.5 dark:border-zinc-800"
                  >
                    <span>{formatInZone(d, effectiveZone)}</span>
                    <span className="text-xs text-zinc-400">{d.toISOString()}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Field by field">
            {parsed.parsed ? (
              <dl className="space-y-1.5 text-[13px]">
                {FIELDS.map((def, i) => (
                  <div
                    key={def.key}
                    className="flex items-baseline justify-between gap-3 border-b border-zinc-100 py-1 last:border-0 dark:border-zinc-800"
                  >
                    <dt className="shrink-0 font-medium">{def.label}</dt>
                    <dd className="text-right font-mono text-xs text-zinc-600 dark:text-zinc-300">
                      {parsed.parsed!.fields[i].raw} —{" "}
                      {describeField(parsed.parsed!.fields[i], def.key)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <EmptyState
                title="No valid expression"
                hint="Once the expression parses, each field is explained here."
              />
            )}
          </Panel>
        </div>

        {parsed.error && <ErrorNotice message={`Could not parse: ${parsed.error}`} />}
      </div>
    </div>
  );
}
