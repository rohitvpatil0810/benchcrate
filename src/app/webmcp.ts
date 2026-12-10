/** App-level WebMCP tool registry.
 *
 * Each feature owns its tool definitions (built on its pure utils); this
 * module is the single place that assembles and registers them. Keep the
 * list short: every tool costs agent context, so tools must stay single
 * purpose and non-overlapping.
 */
import { registerWebMcpTools, type WebMcpToolDefinition } from "@/lib/webmcp";
import { cronPreviewTool } from "@/features/cron-builder/utils/webmcp";
import { formatJsonTool } from "@/features/json-studio/utils/webmcp";

export function allWebMcpTools(): WebMcpToolDefinition[] {
  return [cronPreviewTool(), formatJsonTool()];
}

export function registerAllWebMcpTools(doc: Document = document): boolean {
  return registerWebMcpTools(doc, allWebMcpTools());
}
