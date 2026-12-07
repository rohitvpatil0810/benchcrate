import { describe, expect, it } from "vitest";
import {
  cronWarnings,
  describeCron,
  describeField,
  nextRuns,
  parseCron,
  zonedTimeToUtc,
} from "./cron";

describe("cron parsing", () => {
  it("parses stars, steps, ranges, lists and names", () => {
    const ok = parseCron("*/15 9-17 * jan-mar mon-fri");
    expect(ok.error).toBeUndefined();
    expect(ok.parsed!.minute.values).toEqual([0, 15, 30, 45]);
    expect(ok.parsed!.month.values).toEqual([1, 2, 3]);
    expect(ok.parsed!.dow.values).toEqual([1, 2, 3, 4, 5]);
    expect(parseCron("0 0 * * 7").parsed!.dow.values).toEqual([0]);
    expect(parseCron("@daily").parsed!.hour.values).toEqual([0]);
  });
  it("rejects wrong field counts and out-of-range values", () => {
    expect(parseCron("* * * *").error).toContain("5 fields");
    expect(parseCron("61 * * * *").error).toBeTruthy();
    expect(parseCron("0 0 32 * *").error).toBeTruthy();
    expect(parseCron("0 0 * 13 *").error).toBeTruthy();
    expect(parseCron("*/0 * * * *").error).toBeTruthy();
    expect(parseCron("0 9-5 * * *").error).toBeTruthy();
  });
  it("warns for impossible day/month combos", () => {
    const { parsed } = parseCron("0 0 31 2 *");
    expect(cronWarnings(parsed!)[0]).toContain("never runs");
    expect(cronWarnings(parseCron("0 0 29 2 *").parsed!)).toEqual([]);
  });
});

describe("cron descriptions", () => {
  it("describes common schedules in plain English", () => {
    expect(describeCron("* * * * *")).toBe("Every minute");
    expect(describeCron("0 9 * * *")).toBe("At 09:00");
    expect(describeCron("0 9 * * 1-5")).toBe("At 09:00 on Mon, Tue, Wed, Thu, Fri");
    expect(describeCron("0 0 1 1 *")).toBe("At 00:00 on day 1 of the month in Jan");
  });
  it("explains each field", () => {
    const { parsed } = parseCron("30 9 15 6 3");
    expect(describeField(parsed!.minute, "minute")).toBe("30");
    expect(describeField(parsed!.month, "month")).toBe("Jun");
    expect(describeField(parsed!.dow, "dow")).toBe("Wed");
    expect(describeField(parsed!.dom, "dom")).toBe("15");
  });
});

describe("next runs", () => {
  const from = new Date("2026-01-15T08:00:00Z"); // Thursday
  it("finds daily and weekly runs in UTC", () => {
    expect(nextRuns("0 9 * * *", from, 2, "UTC").map((d) => d.toISOString())).toEqual([
      "2026-01-15T09:00:00.000Z",
      "2026-01-16T09:00:00.000Z",
    ]);
    // Mondays only: Jan 19, 26
    expect(nextRuns("0 9 * * 1", from, 2, "UTC").map((d) => d.toISOString())).toEqual([
      "2026-01-19T09:00:00.000Z",
      "2026-01-26T09:00:00.000Z",
    ]);
  });
  it("handles leap day and month lengths", () => {
    expect(
      nextRuns("0 0 29 2 *", new Date("2023-01-01T00:00:00Z"), 1, "UTC")[0].toISOString(),
    ).toBe("2024-02-29T00:00:00.000Z");
  });
  it("applies the dom/dow OR rule when both are restricted", () => {
    // 1st of month OR Wednesday. From Jan 15 2026 (Thu): Wed Jan 21, Wed Jan 28, Feb 1 (Sun)
    const runs = nextRuns("0 0 1 * 3", from, 3, "UTC").map((d) => d.toISOString());
    expect(runs).toEqual([
      "2026-01-21T00:00:00.000Z",
      "2026-01-28T00:00:00.000Z",
      "2026-02-01T00:00:00.000Z",
    ]);
  });
  it("respects timezones and DST offsets", () => {
    // 9:00 in New York: EST (UTC-5) in winter, EDT (UTC-4) after Mar 8 2026
    expect(
      nextRuns(
        "0 9 * * *",
        new Date("2026-01-15T00:00:00Z"),
        1,
        "America/New_York",
      )[0].toISOString(),
    ).toBe("2026-01-15T14:00:00.000Z");
    expect(
      nextRuns(
        "0 9 * * *",
        new Date("2026-03-10T00:00:00Z"),
        1,
        "America/New_York",
      )[0].toISOString(),
    ).toBe("2026-03-10T13:00:00.000Z");
    expect(new Date(zonedTimeToUtc(2026, 7, 1, 12, 0, "Asia/Kolkata")).toISOString()).toBe(
      "2026-07-01T06:30:00.000Z",
    );
  });
});
