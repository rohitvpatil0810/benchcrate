/** Shared WebMCP registration plumbing.
 *
 * Browsers expose WebMCP as `document.modelContext.registerTool()` (current
 * spec) or, in older experimental Chrome builds, as
 * `navigator.modelContext.provideContext()`. Both are progressive
 * enhancement only: registration is feature-detected, de-duplicated per
 * document, and must never throw into the page.
 */

export interface WebMcpAnnotations {
  readOnlyHint: boolean;
  consequentialHint: boolean;
  untrustedContentHint: boolean;
  debugging?: boolean;
}

export interface WebMcpToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  annotations: WebMcpAnnotations;
  execute: (input?: Record<string, unknown>) => Promise<unknown>;
}

interface ModelContextLike {
  registerTool: (
    tool: WebMcpToolDefinition,
    options?: { signal?: AbortSignal },
  ) => Promise<undefined>;
}

type DocumentWithWebMcp = Document & { modelContext?: ModelContextLike };

type LegacyModelContext = { provideContext?: unknown };

const registeredByDocument = new WeakMap<Document, Set<string>>();

function alreadyRegistered(doc: Document, name: string): boolean {
  return registeredByDocument.get(doc)?.has(name) ?? false;
}

function markRegistered(doc: Document, name: string): void {
  const names = registeredByDocument.get(doc) ?? new Set<string>();
  names.add(name);
  registeredByDocument.set(doc, names);
}

/** Register tools on a document if the browser supports WebMCP.
 *  Returns true when at least one tool was handed to the browser API
 *  (or had already been registered on this document). Never throws. */
export function registerWebMcpTools(doc: Document, tools: WebMcpToolDefinition[]): boolean {
  const fresh = tools.filter((tool) => !alreadyRegistered(doc, tool.name));
  if (fresh.length === 0) return tools.length > 0;
  try {
    const modelContext = (doc as DocumentWithWebMcp).modelContext;
    if (modelContext && typeof modelContext.registerTool === "function") {
      for (const tool of fresh) {
        markRegistered(doc, tool.name);
        // The browser may reject registration (permissions policy, duplicate
        // in another frame): that must never break the page.
        void modelContext.registerTool(tool).catch(() => undefined);
      }
      return true;
    }
    // Legacy origin-trial shape, still present in some experimental builds.
    const legacyContext = (globalThis as { navigator?: { modelContext?: LegacyModelContext } })
      .navigator?.modelContext;
    const provideContext = legacyContext?.provideContext;
    if (typeof provideContext === "function") {
      for (const tool of fresh) markRegistered(doc, tool.name);
      (provideContext as (ctx: { tools: unknown[] }) => void).call(legacyContext, {
        tools: fresh.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          execute: async (input?: Record<string, unknown>) => ({
            content: [{ type: "text", text: JSON.stringify(await tool.execute(input ?? {})) }],
          }),
        })),
      });
      return true;
    }
  } catch {
    /* WebMCP is progressive enhancement only. */
  }
  return false;
}
