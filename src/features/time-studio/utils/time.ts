/** Timestamp/date utilities built on native Date + Intl.
 *  Zone conversions use Intl offset probing (two-pass) so DST transitions
 *  resolve to the wall-clock time the user picked; nonexistent/ambiguous
 *  spring-forward / fall-back wall times resolve to the post-transition
 *  offset (documented in the UI). */

export type TimeUnit = "seconds" | "minutes" | "hours" | "days" | "weeks" | "months" | "years";

export const LOCAL_ZONE = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function supportedZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  return intl.supportedValuesOf?.("timeZone") ?? ["UTC"];
}

interface ZoneParts {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  s: number;
}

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

/** Wall-clock time in `timeZone` -> UTC epoch ms. */
export function zonedWallTimeToUtc(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s = 0,
  timeZone: string,
): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const first = guess - zoneOffsetMs(guess, timeZone);
  return guess - zoneOffsetMs(first, timeZone);
}

export type WallTime = ZoneParts;

export function utcToWallTime(ts: number, timeZone: string): WallTime {
  return zoneParts(ts, timeZone);
}

export type DetectedUnit = "seconds" | "milliseconds" | "unknown";

/** Heuristic: |value| >= 1e12 is treated as milliseconds, 1e9..1e12 as seconds. */
export function parseUnixInput(raw: string): { ms?: number; unit: DetectedUnit; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { unit: "unknown", error: "Enter a Unix timestamp." };
  const n = Number(trimmed);
  if (!Number.isFinite(n))
    return { unit: "unknown", error: `"${trimmed.slice(0, 24)}" is not a number.` };
  const abs = Math.abs(n);
  if (abs >= 1e12) return { ms: n, unit: "milliseconds" };
  if (abs >= 1e9) return { ms: n * 1000, unit: "seconds" };
  // Small numbers (e.g. minutes/ratings) — still interpret as seconds in 2001..2033-ish range check by caller display.
  return { ms: n * 1000, unit: "seconds" };
}

export function formatInZone(
  ts: number,
  timeZone: string,
  style: "long" | "medium" = "long",
): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    ...(style === "long" ? { timeZoneName: "shortOffset" } : {}),
  }).format(new Date(ts));
}

export function isoInZone(ts: number, timeZone: string): string {
  const p = zoneParts(ts, timeZone);
  const pad = (v: number, n = 2) => String(v).padStart(n, "0");
  const offsetMin = Math.round(zoneOffsetMs(ts, timeZone) / 60000);
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

const SECOND = 1000,
  MINUTE = 60 * SECOND,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR;

export function relativeTime(ts: number, now: number = Date.now()): string {
  const diff = ts - now;
  const future = diff >= 0;
  const abs = Math.abs(diff);
  const phrase = (n: number, unit: string) =>
    `${future ? "in" : ""} ${n} ${unit}${n === 1 ? "" : "s"}${future ? "" : " ago"}`.trim();
  if (abs < 10 * SECOND) return "just now";
  if (abs < MINUTE) return phrase(Math.round(abs / SECOND), "second");
  if (abs < HOUR) return phrase(Math.round(abs / MINUTE), "minute");
  if (abs < DAY) return phrase(Math.round(abs / HOUR), "hour");
  if (abs < 30 * DAY) return phrase(Math.round(abs / DAY), "day");
  if (abs < 365 * DAY) return phrase(Math.round(abs / (30 * DAY)), "month");
  return phrase(Math.round(abs / (365 * DAY)), "year");
}

export interface DurationBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

/** Absolute difference between two instants, broken down (no calendar months). */
export function durationBetween(a: number, b: number): DurationBreakdown {
  const totalSeconds = Math.round(Math.abs(b - a) / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}

/**
 * Add a calendar-aware amount in a wall-clock zone: days/weeks/months/years
 * move the wall date (so 09:00 stays 09:00 across DST), smaller units are
 * exact elapsed durations.
 */
export function addToEpoch(ts: number, amount: number, unit: TimeUnit, timeZone: string): number {
  if (unit === "seconds") return ts + amount * 1000;
  if (unit === "minutes") return ts + amount * 60_000;
  if (unit === "hours") return ts + amount * 3_600_000;
  const p = zoneParts(ts, timeZone);
  const daysIn = (y: number, mo1: number) => new Date(Date.UTC(y, mo1, 0)).getUTCDate();
  const base = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
  const shifted = new Date(base);
  if (unit === "days") shifted.setUTCDate(shifted.getUTCDate() + amount);
  else if (unit === "weeks") shifted.setUTCDate(shifted.getUTCDate() + amount * 7);
  else if (unit === "months") {
    // Clamp the day to the target month (Jan 31 + 1 month -> Feb 28/29)
    const total = p.y * 12 + (p.mo - 1) + amount;
    const ty = Math.floor(total / 12);
    const tm = total - ty * 12 + 1;
    shifted.setUTCFullYear(ty, tm - 1, Math.min(p.d, daysIn(ty, tm)));
  } else {
    const ty = p.y + amount;
    shifted.setUTCFullYear(ty, p.mo - 1, Math.min(p.d, daysIn(ty, p.mo)));
  }
  return zonedWallTimeToUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    shifted.getUTCHours(),
    shifted.getUTCMinutes(),
    shifted.getUTCSeconds(),
    timeZone,
  );
}

/** Parse a datetime-local / ISO-ish string as wall time in `timeZone`. */
export function parseWallTimeInput(value: string, timeZone: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value.trim());
  if (m) {
    return zonedWallTimeToUtc(
      Number(m[1]),
      Number(m[2]),
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
      Number(m[6] ?? 0),
      timeZone,
    );
  }
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (d) return zonedWallTimeToUtc(Number(d[1]), Number(d[2]), Number(d[3]), 0, 0, 0, timeZone);
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function toDateTimeLocalValue(ts: number, timeZone: string): string {
  const p = zoneParts(ts, timeZone);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`;
}
