import { describe, expect, it, vi } from "vitest";
import { registerWebMcpTools, type WebMcpToolDefinition } from "./webmcp";

function makeTool(name: string): WebMcpToolDefinition {
  return {
    name,
    title: name,
    description: `Tool ${name}`,
    inputSchema: { type: "object", properties: {} },
    outputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: false },
    execute: async () => ({ ok: true }),
  };
}

describe("registerWebMcpTools", () => {
  it("registers each tool once per document and reports success", () => {
    const registerTool = vi.fn(async () => undefined);
    const doc = { modelContext: { registerTool } } as unknown as Document;
    const tools = [makeTool("alpha"), makeTool("beta")];

    expect(registerWebMcpTools(doc, tools)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(2);
    expect(registerTool).toHaveBeenCalledWith(expect.objectContaining({ name: "alpha" }));
    expect(registerTool).toHaveBeenCalledWith(expect.objectContaining({ name: "beta" }));

    // Re-registering the same names on the same document is a no-op.
    expect(registerWebMcpTools(doc, tools)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(2);
  });

  it("returns false and does not throw when WebMCP is unavailable", () => {
    expect(registerWebMcpTools({} as Document, [makeTool("alpha")])).toBe(false);
  });

  it("swallows registration rejections so the page never breaks", async () => {
    const registerTool = vi.fn(() => Promise.reject<undefined>(new Error("NotAllowedError")));
    const doc = { modelContext: { registerTool } } as unknown as Document;
    expect(registerWebMcpTools(doc, [makeTool("alpha")])).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
  });
});
