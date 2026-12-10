import { describe, expect, it, vi } from "vitest";
import { allWebMcpTools, registerAllWebMcpTools } from "./webmcp";

describe("allWebMcpTools", () => {
  it("exposes uniquely named tools", () => {
    const tools = allWebMcpTools();
    const names = tools.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("preview_cron_next_runs");
    for (const tool of tools) {
      expect(tool.name).toMatch(/^[a-z0-9_-]+$/);
      expect(tool.description.length).toBeGreaterThan(40);
    }
  });
});

describe("registerAllWebMcpTools", () => {
  it("registers every tool on WebMCP-capable documents", () => {
    const registerTool = vi.fn(async () => undefined);
    const doc = { modelContext: { registerTool } } as unknown as Document;
    expect(registerAllWebMcpTools(doc)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(allWebMcpTools().length);
  });

  it("is a safe no-op without WebMCP", () => {
    expect(registerAllWebMcpTools({} as Document)).toBe(false);
  });
});
