import { describe, expect, it } from "vitest";
import {
  addToEpoch,
  durationBetween,
  formatInZone,
  isoInZone,
  parseUnixInput,
  parseWallTimeInput,
  relativeTime,
  zonedWallTimeToUtc,
} from "./time";

describe("time studio", () => {
  it("detects seconds vs milliseconds", () => {
    expect(parseUnixInput("1767225600")).toMatchObject({ unit: "seconds", ms: 1767225600000 });
    expect(parseUnixInput("1767225600000")).toMatchObject({
      unit: "milliseconds",
      ms: 1767225600000,
    });
    expect(parseUnixInput("not-a-number").error).toBeTruthy();
    expect(parseUnixInput("").error).toBeTruthy();
  });

  it("converts wall time in a zone to UTC across DST", () => {
    // 09:00 New York: EST in Jan (UTC-5), EDT in Jul (UTC-4)
    expect(
      new Date(zonedWallTimeToUtc(2026, 1, 15, 9, 0, 0, "America/New_York")).toISOString(),
    ).toBe("2026-01-15T14:00:00.000Z");
    expect(
      new Date(zonedWallTimeToUtc(2026, 7, 15, 9, 0, 0, "America/New_York")).toISOString(),
    ).toBe("2026-07-15T13:00:00.000Z");
    expect(new Date(zonedWallTimeToUtc(2026, 7, 15, 9, 0, 0, "Asia/Kolkata")).toISOString()).toBe(
      "2026-07-15T03:30:00.000Z",
    );
  });

  it("formats ISO with the zone offset and parses wall inputs", () => {
    expect(isoInZone(Date.UTC(2026, 0, 15, 14, 0, 0), "America/New_York")).toBe(
      "2026-01-15T09:00:00-05:00",
    );
    expect(isoInZone(Date.UTC(2026, 6, 15, 13, 0, 0), "America/New_York")).toBe(
      "2026-07-15T09:00:00-04:00",
    );
    const ts = parseWallTimeInput("2026-07-15T09:00", "Asia/Kolkata");
    expect(new Date(ts!).toISOString()).toBe("2026-07-15T03:30:00.000Z");
    expect(formatInZone(Date.UTC(2026, 0, 15, 14), "America/New_York")).toContain("09:00:00");
  });

  it("does calendar arithmetic that keeps wall time across DST", () => {
    const start = zonedWallTimeToUtc(2026, 3, 7, 9, 0, 0, "America/New_York"); // Sat before spring-forward
    const plusDay = addToEpoch(start, 1, "days", "America/New_York");
    expect(new Date(plusDay).toISOString()).toBe("2026-03-08T13:00:00.000Z"); // still 09:00 local (EDT)
    const plusMonth = addToEpoch(
      zonedWallTimeToUtc(2026, 1, 31, 12, 0, 0, "UTC"),
      1,
      "months",
      "UTC",
    );
    expect(new Date(plusMonth).toISOString()).toBe("2026-02-28T12:00:00.000Z"); // Jan31 + 1mo clamps to Feb 28
    expect(addToEpoch(0, 90, "minutes", "UTC")).toBe(90 * 60_000);
  });

  it("describes relative time and durations", () => {
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);
    expect(relativeTime(now - 5_000, now)).toBe("just now");
    expect(relativeTime(now - 5 * 60_000, now)).toContain("5 minutes ago");
    expect(relativeTime(now + 2 * 3_600_000, now)).toContain("in 2 hours");
    expect(durationBetween(now, now + 90_061_000)).toEqual({
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
      totalSeconds: 90061,
    });
  });
});
