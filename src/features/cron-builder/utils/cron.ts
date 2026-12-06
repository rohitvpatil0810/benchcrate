/** Five-field cron: minute hour day-of-month month day-of-week.
 *  Dialect: standard Vixie-style. Weekday 0 and 7 are both Sunday.
 *  When both day-of-month and day-of-week are restricted, a date matches
 *  when EITHER matches (the classic cron OR rule). No seconds/year/@macros
 *  (except a few @aliases expanded on parse). */

export interface CronField {
  raw: string;
  values: number[];
  restricted: boolean;
}

export interface ParsedCron {
  minute: CronField;
  hour: CronField;
  dom: CronField;
  month: CronField;
  dow: CronField;
  fields: CronField[];
}

const MONTH_NAMES: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const DOW_NAMES: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};
export const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export const DOW_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const ALIASES: Record<string, string> = {
  "@every": "* * * * *",
  "@hourly": "0 * * * *",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@weekly": "0 0 * * 0",
  "@monthly": "0 0 1 * *",
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
};

interface FieldSpec {
  min: number;
  max: number;
  names?: Record<string, number>;
  normalize?: (v: number) => number;
}
const SPECS: FieldSpec[] = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12, names: MONTH_NAMES },
  { min: 0, max: 7, names: DOW_NAMES, normalize: (v) => (v === 7 ? 0 : v) },
];

function parseAtom(token: string, spec: FieldSpec): number {
  const named = spec.names?.[token.toLowerCase()];
  const v = named !== undefined ? named : Number(token);
  if (
    !Number.isInteger(v) ||
    (String(v) !== token.trim() && named === undefined && !/^\d+$/.test(token.trim()))
  ) {
    throw new Error(`Invalid value "${token}".`);
  }
  if (v < spec.min || v > spec.max)
    throw new Error(`Value ${v} is outside ${spec.min}-${spec.max}.`);
  return v;
}

export function parseCronField(raw: string, spec: FieldSpec): CronField {
  const values = new Set<number>();
  for (const part of raw.split(",")) {
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) throw new Error(`Invalid step "${stepPart}".`);
    let lo: number, hi: number;
    if (rangePart === "*") {
      lo = spec.min;
      hi = spec.max;
    } else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-");
      lo = parseAtom(a, spec);
      hi = parseAtom(b, spec);
      if (lo > hi) throw new Error(`Range "${rangePart}" is inverted.`);
    } else {
      lo = parseAtom(rangePart, spec);
      hi = stepPart !== undefined ? spec.max : lo;
    }
    for (let v = lo; v <= hi; v += step) values.add(spec.normalize ? spec.normalize(v) : v);
  }
  const sorted = [...values].sort((a, b) => a - b);
  return { raw, values: sorted, restricted: raw.trim() !== "*" };
}

export function parseCron(expression: string): { parsed?: ParsedCron; error?: string } {
  const expr = (ALIASES[expression.trim().toLowerCase()] ?? expression.trim()).trim();
  const parts = expr.split(/\s+/).filter(Boolean);
  if (parts.length !== 5)
    return { error: `Expected 5 fields (minute hour day month weekday), found ${parts.length}.` };
  try {
    const fields = parts.map((p, i) => parseCronField(p, SPECS[i]));
    return {
      parsed: {
        minute: fields[0],
        hour: fields[1],
        dom: fields[2],
        month: fields[3],
        dow: fields[4],
        fields,
      },
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Invalid cron expression." };
  }
}

/** Warn about schedules that can never fire (e.g. Feb 31). */
export function cronWarnings(p: ParsedCron): string[] {
  const warnings: string[] = [];
  const daysInMonth2024 = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const maxPossible = Math.max(...p.month.values.map((m) => daysInMonth2024[m - 1] ?? 31));
  const minDom = Math.min(...p.dom.values);
  if (p.dom.restricted && minDom > maxPossible) {
    warnings.push(
      `This never runs: day ${minDom} does not exist in the selected month(s) (max ${maxPossible}).`,
    );
  }
  return warnings;
}

const fmtList = (vals: number[], labels?: string[]): string =>
  vals.map((v) => labels?.[v] ?? String(v)).join(", ");

export function describeField(
  field: CronField,
  kind: "minute" | "hour" | "dom" | "month" | "dow",
): string {
  const names =
    kind === "month"
      ? MONTH_LABELS.reduce<Record<number, string>>((acc, l, i) => ({ ...acc, [i + 1]: l }), {})
      : kind === "dow"
        ? DOW_LABELS.reduce<Record<number, string>>((acc, l, i) => ({ ...acc, [i]: l }), {})
        : undefined;
  const show = (vals: number[]) => vals.map((v) => names?.[v] ?? String(v)).join(", ");
  if (!field.restricted) {
    return {
      minute: "every minute",
      hour: "every hour",
      dom: "every day of the month",
      month: "every month",
      dow: "every day of the week",
    }[kind];
  }
  if (field.raw.includes("/") && !field.raw.includes(","))
    return `every ${field.raw.split("/")[1]} (${field.raw})`;
  return show(field.values);
}

export function describeCron(expr: string): string {
  const { parsed, error } = parseCron(expr);
  if (error || !parsed) return `Invalid expression: ${error ?? ""}`.trim();
  const { minute, hour, dom, month, dow } = parsed;
  const isFull = (f: CronField, size: number) => f.values.length === size;

  let time: string;
  if (isFull(minute, 60) && isFull(hour, 24)) time = "Every minute";
  else if (isFull(minute, 60)) time = "Every hour";
  else if (isFull(hour, 24)) time = `At minute ${fmtList(minute.values)} of every hour`;
  else if (hour.values.length <= 6 && minute.values.length <= 6) {
    const times: string[] = [];
    for (const h of hour.values)
      for (const m of minute.values)
        times.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    time = `At ${times.join(", ")}`;
  } else {
    time = `At hour ${fmtList(hour.values)} minute ${fmtList(minute.values)}`;
  }

  const dateParts: string[] = [];
  if (dom.restricted && dow.restricted) {
    dateParts.push(
      `on day ${fmtList(dom.values)} of the month or on ${fmtList(dow.values, DOW_LABELS)}`,
    );
  } else if (dow.restricted) {
    dateParts.push(`on ${fmtList(dow.values, DOW_LABELS)}`);
  } else if (dom.restricted) {
    dateParts.push(`on day ${fmtList(dom.values)} of the month`);
  }
  if (month.restricted) {
    dateParts.push(`in ${month.values.map((m) => MONTH_LABELS[m - 1]).join(", ")}`);
  }
  return [time, ...dateParts].join(" ");
}

/* ------------------------- next-run computation ------------------------ */

type ZoneParts = { y: number; mo: number; d: number; h: number; mi: number; s: number };

function zoneParts(ts: number, timeZone: string): ZoneParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return {
    y: get("year"),
    mo: get("month"),
    d: get("day"),
    h: get("hour") % 24,
    mi: get("minute"),
    s: get("second"),
  };
}

function zoneOffsetMs(ts: number, timeZone: string): number {
  const p = zoneParts(ts, timeZone);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ts / 1000) * 1000;
}

export function zonedTimeToUtc(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  timeZone: string,
): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const first = guess - zoneOffsetMs(guess, timeZone);
  return guess - zoneOffsetMs(first, timeZone);
}

export function nextRuns(
  expression: string,
  from: Date = new Date(),
  count = 5,
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
): Date[] {
  const { parsed } = parseCron(expression);
  if (!parsed) return [];
  const out: Date[] = [];
  const start = zoneParts(from.getTime(), timeZone);
  const minuteSet = parsed.minute.values;
  const hourSet = parsed.hour.values;
  const monthSet = new Set(parsed.month.values);
  const domSet = new Set(parsed.dom.values);
  const dowSet = new Set(parsed.dow.values);

  for (let dayOffset = 0; dayOffset <= 366 * 4 && out.length < count; dayOffset++) {
    const cal = new Date(Date.UTC(start.y, start.mo - 1, start.d + dayOffset));
    const y = cal.getUTCFullYear(),
      mo = cal.getUTCMonth() + 1,
      d = cal.getUTCDate();
    if (!monthSet.has(mo)) continue;
    const dow = cal.getUTCDay();
    const domMatch = domSet.has(d);
    const dowMatch = dowSet.has(dow);
    const dateMatch =
      parsed.dom.restricted && parsed.dow.restricted ? domMatch || dowMatch : domMatch && dowMatch;
    if (!dateMatch) continue;
    for (const h of hourSet) {
      for (const mi of minuteSet) {
        const ts = zonedTimeToUtc(y, mo, d, h, mi, timeZone);
        if (ts > from.getTime()) out.push(new Date(ts));
        if (out.length >= count) break;
      }
      if (out.length >= count) break;
    }
  }
  return out;
}

export function formatInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export const PRESETS: Array<{ name: string; expression: string }> = [
  { name: "Every minute", expression: "* * * * *" },
  { name: "Hourly", expression: "0 * * * *" },
  { name: "Daily 09:00", expression: "0 9 * * *" },
  { name: "Weekdays 09:00", expression: "0 9 * * 1-5" },
  { name: "Weekly Mon 09:00", expression: "0 9 * * 1" },
  { name: "Monthly 1st 09:00", expression: "0 9 1 * *" },
  { name: "Yearly Jan 1", expression: "0 0 1 1 *" },
];

export const COMMON_ZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
];
