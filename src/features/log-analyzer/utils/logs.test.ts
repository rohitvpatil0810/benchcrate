import { describe, expect, it } from "vitest";
import {
  countByLevel,
  exportLogsJson,
  exportLogsText,
  filterLogs,
  parseLogLine,
  parseLogs,
  topRepeated,
} from "./logs";

describe("log analyzer parsing", () => {
  it("parses Spring/Java style lines", () => {
    const e = parseLogLine("2026-01-15T08:00:01.120Z ERROR com.example.App - failed to start", 1);
    expect(e.level).toBe("ERROR");
    expect(e.timestamp).toBe(Date.parse("2026-01-15T08:00:01.120Z"));
    expect(e.message).toContain("failed to start");
  });

  it("parses JSON structured logs with numeric levels and extra fields", () => {
    const e = parseLogLine(
      '{"level":50,"time":"2026-01-15T08:00:04.500Z","msg":"db timeout","queryId":"q-1"}',
      7,
    );
    expect(e.level).toBe("ERROR");
    expect(e.message).toBe("db timeout");
    expect(e.fields).toEqual({ queryId: "q-1" });
    expect(e.timestamp).toBe(Date.parse("2026-01-15T08:00:04.500Z"));
  });

  it("parses bracketed levels and syslog timestamps", () => {
    const e = parseLogLine("Jan 15 08:00:06 host node[812]: [WARN] low memory", 3);
    expect(e.level).toBe("WARN");
    expect(e.timestamp).toBeDefined();
    expect(e.message).toContain("low memory");
  });

  it("falls back to UNKNOWN without dropping the line", () => {
    const e = parseLogLine("random unstructured output", 1);
    expect(e.level).toBe("UNKNOWN");
    expect(e.message).toBe("random unstructured output");
  });
});

describe("log filtering and stats", () => {
  const entries = parseLogs(
    [
      "2026-01-15T08:00:00Z INFO startup",
      "2026-01-15T08:01:00Z WARN disk almost full",
      "2026-01-15T08:02:00Z ERROR disk almost full",
      "2026-01-15T08:03:00Z ERROR disk almost full",
      "plain line",
    ].join("\n"),
  );

  it("counts by level and finds repeated messages", () => {
    expect(countByLevel(entries)).toMatchObject({ INFO: 1, WARN: 1, ERROR: 2, UNKNOWN: 1 });
    expect(topRepeated(entries)[0]).toEqual({ message: "disk almost full", count: 3 });
  });

  it("filters by severity (UNKNOWN always passes), search and time range", () => {
    const severe = filterLogs(entries, { minLevel: "WARN", query: "" });
    expect(severe.map((e) => e.line)).toEqual([2, 3, 4, 5]);
    const searched = filterLogs(entries, { minLevel: "TRACE", query: "DISK" });
    expect(searched).toHaveLength(3);
    const ranged = filterLogs(entries, {
      minLevel: "TRACE",
      query: "",
      from: Date.parse("2026-01-15T08:01:30Z"),
      to: Date.parse("2026-01-15T08:02:30Z"),
    });
    expect(ranged.map((e) => e.line)).toEqual([3]);
  });

  it("exports filtered results as text and JSON", () => {
    const filtered = filterLogs(entries, { minLevel: "ERROR", query: "" });
    expect(exportLogsText(filtered)).toContain("08:02");
    const json = JSON.parse(exportLogsJson(filtered)) as Array<Record<string, unknown>>;
    expect(json[0]).toMatchObject({ level: "ERROR", message: "disk almost full" });
    expect(json[0].timestamp).toBe("2026-01-15T08:02:00.000Z");
  });
});
