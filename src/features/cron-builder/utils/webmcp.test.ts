import { describe, expect, it, vi } from "vitest";
import {
  CRON_PREVIEW_TOOL_NAME,
  cronPreviewTool,
  previewNextRuns,
  registerCronPreviewTool,
  type CronPreviewResult,
} from "./webmcp";

const FROM = new Date("2026-01-15T08:00:00Z"); // Thursday

describe("previewNextRuns", () => {
  it("returns the next five weekday 09:00 runs in the requested timezone", () => {
    const result = previewNextRuns({ expression: "0 9 * * 1-5", timeZone: "UTC" }, FROM);
    expect(result.error).toBeUndefined();
    expect(result.description).toBe("At 09:00 on Mon, Tue, Wed, Thu, Fri");
    expect(result.timeZone).toBe("UTC");
    expect(result.nextRuns.map((r) => r.iso)).toEqual([
      "2026-01-15T09:00:00.000Z",
      "2026-01-16T09:00:00.000Z",
      "2026-01-19T09:00:00.000Z",
      "2026-01-20T09:00:00.000Z",
      "2026-01-21T09:00:00.000Z",
    ]);
    expect(result.nextRuns[0].local).toContain("Jan 15");
  });

  it("defaults to five runs and clamps count to 1-5", () => {
    expect(
      previewNextRuns({ expression: "0 9 * * *", timeZone: "UTC", count: 2 }, FROM).nextRuns,
    ).toHaveLength(2);
    expect(
      previewNextRuns({ expression: "0 9 * * *", timeZone: "UTC", count: 99 }, FROM).nextRuns,
    ).toHaveLength(5);
    expect(
      previewNextRuns({ expression: "0 9 * * *", timeZone: "UTC", count: 0 }, FROM).nextRuns,
    ).toHaveLength(1);
  });

  it("defaults the timezone to the browser zone", () => {
    const result = previewNextRuns({ expression: "0 9 * * *" }, FROM);
    expect(result.timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(result.nextRuns).toHaveLength(5);
  });

  it("applies timezone offsets (no UTC conversion shortcuts)", () => {
    const result = previewNextRuns({ expression: "0 9 * * *", timeZone: "America/New_York" }, FROM);
    expect(result.nextRuns[0].iso).toBe("2026-01-15T14:00:00.000Z");
  });

  it("reports actionable errors instead of throwing on bad input", () => {
    const missing = previewNextRuns({}, FROM);
    expect(missing.error).toContain("expression is required");
    expect(missing.nextRuns).toEqual([]);

    const badExpr = previewNextRuns({ expression: "* * * *", timeZone: "UTC" }, FROM);
    expect(badExpr.error).toContain("5 fields");

    const badZone = previewNextRuns({ expression: "0 9 * * *", timeZone: "Mars/Olympus" }, FROM);
    expect(badZone.error).toContain('Invalid timeZone "Mars/Olympus"');
  });

  it("warns when the schedule can never run", () => {
    const result = previewNextRuns({ expression: "0 0 31 2 *", timeZone: "UTC" }, FROM);
    expect(result.error).toBeUndefined();
    expect(result.warnings[0]).toContain("never runs");
    expect(result.nextRuns).toEqual([]);
  });
});

describe("cronPreviewTool", () => {
  it("declares a read-only tool with expression and timezone inputs", () => {
    const tool = cronPreviewTool();
    expect(tool.name).toBe(CRON_PREVIEW_TOOL_NAME);
    expect(tool.annotations.readOnlyHint).toBe(true);
    expect(tool.annotations.consequentialHint).toBe(false);
    const schema = tool.inputSchema as {
      required: string[];
      properties: Record<string, { type: string }>;
    };
    expect(schema.required).toEqual(["expression"]);
    expect(schema.properties.expression.type).toBe("string");
    expect(schema.properties.timeZone.type).toBe("string");
  });

  it("executes through the same preview logic as the UI", async () => {
    const tool = cronPreviewTool();
    const result = (await tool.execute({
      expression: "0 9 * * *",
      timeZone: "UTC",
    })) as CronPreviewResult;
    expect(result.nextRuns).toHaveLength(5);
    expect(result.nextRuns[0].iso.endsWith("T09:00:00.000Z")).toBe(true);
  });
});

describe("registerCronPreviewTool", () => {
  it("registers once on documents with modelContext and is safe when absent", async () => {
    const registerTool = vi.fn(async () => undefined);
    const doc = { modelContext: { registerTool } } as unknown as Document;

    expect(registerCronPreviewTool(doc)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(1);
    expect(registerTool).toHaveBeenCalledWith(
      expect.objectContaining({ name: CRON_PREVIEW_TOOL_NAME }),
    );

    // Second call on the same document must not double-register.
    expect(registerCronPreviewTool(doc)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(1);

    expect(registerCronPreviewTool({} as Document)).toBe(false);
    await Promise.resolve();
  });

  it("swallows registration rejections so the page never breaks", async () => {
    const registerTool = vi.fn(() => Promise.reject<undefined>(new Error("NotAllowedError")));
    const doc = { modelContext: { registerTool } } as unknown as Document;
    expect(registerCronPreviewTool(doc)).toBe(true);
    await Promise.resolve();
  });
});
