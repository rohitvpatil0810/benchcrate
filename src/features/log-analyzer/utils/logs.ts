/** Local log parsing with heuristic format detection.
 *  Formats recognized: JSON lines (level/time/msg-style keys), ISO-timestamp
 *  lines with a level token (Spring Boot, Node, generic), bracketed levels
 *  ([INFO]), and syslog-style "Mon DD HH:MM:SS host process: message".
 *  Detection is best-effort — unrecognized lines become UNKNOWN entries. */

export type LogLevel = "TRACE" | "DEBUG" | "INFO" | "WARN" | "ERROR" | "UNKNOWN";

export interface LogEntry {
  line: number;
  raw: string;
  level: LogLevel;
  message: string;
  timestamp?: number;
  timestampRaw?: string;
  /** Extra structured fields from JSON logs (stringified). */
  fields?: Record<string, string>;
}

export const LEVEL_ORDER: Record<LogLevel, number> = {
  UNKNOWN: -1,
  TRACE: 0,
  DEBUG: 1,
  INFO: 2,
  WARN: 3,
  ERROR: 4,
};

const ISO_RE = /(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)/;
const SYSLOG_RE = /^([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+/;
const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

export function normalizeLevel(raw: unknown): LogLevel {
  if (typeof raw === "number") {
    return raw >= 50
      ? "ERROR"
      : raw >= 40
        ? "WARN"
        : raw >= 30
          ? "INFO"
          : raw >= 20
            ? "DEBUG"
            : "TRACE";
  }
  const s = String(raw ?? "")
    .trim()
    .toUpperCase();
  if (s === "WARNING" || s === "WARN") return "WARN";
  if (s === "ERR" || s === "ERROR" || s === "FATAL" || s === "CRITICAL") return "ERROR";
  if (s === "INFO" || s === "INFORMATION") return "INFO";
  if (s === "DEBUG") return "DEBUG";
  if (s === "TRACE" || s === "VERBOSE") return "TRACE";
  return "UNKNOWN";
}

function parseTimestampRaw(raw: string): number | undefined {
  const iso = Date.parse(raw.replace(" ", "T"));
  if (Number.isFinite(iso)) return iso;
  const m = /^([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})/.exec(raw);
  if (m && m[1] in MONTHS) {
    return Date.UTC(
      new Date().getUTCFullYear(),
      MONTHS[m[1]],
      Number(m[2]),
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
    );
  }
  return undefined;
}

function parseJsonLine(line: string, lineNo: number): LogEntry | undefined {
  const trimmed = line.trim();
  if (!trimmed.startsWith("{")) return undefined;
  let obj: unknown;
  try {
    obj = JSON.parse(trimmed) as unknown;
  } catch {
    return undefined;
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const rec = obj as Record<string, unknown>;
  const levelRaw = rec.level ?? rec.severity ?? rec.lvl ?? rec.sev;
  const timeRaw = rec.time ?? rec.timestamp ?? rec.ts ?? rec["@timestamp"] ?? rec.datetime;
  const msgRaw = rec.msg ?? rec.message ?? rec.event ?? rec.log;
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (
      ![
        "level",
        "severity",
        "lvl",
        "sev",
        "time",
        "timestamp",
        "ts",
        "@timestamp",
        "datetime",
        "msg",
        "message",
        "event",
        "log",
      ].includes(k)
    ) {
      fields[k] = typeof v === "string" ? v : JSON.stringify(v);
    }
  }
  return {
    line: lineNo,
    raw: line,
    level: normalizeLevel(levelRaw),
    message: msgRaw !== undefined ? String(msgRaw) : trimmed,
    timestamp: timeRaw !== undefined ? parseTimestampRaw(String(timeRaw)) : undefined,
    timestampRaw: timeRaw !== undefined ? String(timeRaw) : undefined,
    fields: Object.keys(fields).length ? fields : undefined,
  };
}

const LEVEL_RE =
  /\[(TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\]|\b(TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\b/;

export function parseLogLine(line: string, lineNo: number): LogEntry {
  const json = parseJsonLine(line, lineNo);
  if (json) return json;

  const head = line.slice(0, 120);
  const levelMatch = LEVEL_RE.exec(head);
  const level = levelMatch ? normalizeLevel(levelMatch[1] ?? levelMatch[2]) : "UNKNOWN";

  const isoMatch = ISO_RE.exec(line);
  const syslogMatch = SYSLOG_RE.exec(line);
  const timestampRaw = isoMatch?.[1] ?? syslogMatch?.[1];
  const timestamp = timestampRaw ? parseTimestampRaw(timestampRaw) : undefined;

  // Message: drop the detected timestamp + level prefix when present.
  let message = line;
  if (isoMatch && isoMatch.index <= 40)
    message = message.slice(isoMatch.index + isoMatch[0].length);
  else if (syslogMatch) message = message.slice(syslogMatch[0].length);
  if (levelMatch) {
    const idx = message.toUpperCase().indexOf(levelMatch[0].toUpperCase());
    if (idx >= 0 && idx < 60) message = message.slice(idx + levelMatch[0].length);
  }
  message = message.replace(/^[\s:|-]+/, "").trim() || line.trim();
  return { line: lineNo, raw: line, level, message, timestamp, timestampRaw };
}

export function parseLogs(text: string): LogEntry[] {
  if (!text.trim()) return [];
  return text.split(/\r\n|\r|\n/).map((line, i) => parseLogLine(line, i + 1));
}

export interface LogFilter {
  minLevel: LogLevel;
  query: string;
  from?: number;
  to?: number;
}

export function filterLogs(entries: LogEntry[], filter: LogFilter): LogEntry[] {
  const q = filter.query.trim().toLowerCase();
  const min = LEVEL_ORDER[filter.minLevel];
  return entries.filter((e) => {
    // UNKNOWN entries can't be classified, so they pass any severity floor.
    if (e.level !== "UNKNOWN" && LEVEL_ORDER[e.level] < min) return false;
    if (q && !e.raw.toLowerCase().includes(q)) return false;
    if (filter.from !== undefined && (e.timestamp === undefined || e.timestamp < filter.from))
      return false;
    if (filter.to !== undefined && (e.timestamp === undefined || e.timestamp > filter.to))
      return false;
    return true;
  });
}

export function countByLevel(entries: LogEntry[]): Record<LogLevel, number> {
  const counts: Record<LogLevel, number> = {
    TRACE: 0,
    DEBUG: 0,
    INFO: 0,
    WARN: 0,
    ERROR: 0,
    UNKNOWN: 0,
  };
  for (const e of entries) counts[e.level]++;
  return counts;
}

export function topRepeated(
  entries: LogEntry[],
  limit = 10,
): Array<{ message: string; count: number }> {
  const map = new Map<string, number>();
  for (const e of entries) {
    const key = e.message.trim();
    if (key) map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([message, count]) => ({ message, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function exportLogsText(entries: LogEntry[]): string {
  return entries.map((e) => e.raw).join("\n");
}

export function exportLogsJson(entries: LogEntry[]): string {
  return JSON.stringify(
    entries.map((e) => ({
      line: e.line,
      level: e.level,
      timestamp: e.timestamp !== undefined ? new Date(e.timestamp).toISOString() : undefined,
      message: e.message,
      ...(e.fields ? { fields: e.fields } : {}),
    })),
    null,
    2,
  );
}

export const SAMPLE_LOGS = `2026-01-15T08:00:01.120Z INFO  com.example.App - startup complete in 812ms
2026-01-15T08:00:02.004Z DEBUG com.example.store - cache hit key=user:42
{"level":30,"time":"2026-01-15T08:00:03.000Z","msg":"request received","path":"/api/users"}
{"level":50,"time":"2026-01-15T08:00:04.500Z","msg":"database timeout after 3000ms","queryId":"q-881"}
2026-01-15T08:00:05.010+05:30 WARN  com.example.store - retrying connection (attempt 2)
Jan 15 08:00:06 benchcrate-web node[812]: [ERROR] unhandled rejection in worker
2026-01-15T08:00:07.250Z INFO  com.example.App - shutdown hook registered`;
