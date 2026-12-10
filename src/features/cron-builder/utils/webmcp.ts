/** WebMCP tool for the Cron Builder.
 *
 * Publishes the same pure logic the UI uses (parseCron / nextRuns in ./cron)
 * as a read-only tool that browser AI agents can discover and invoke through
 * `document.modelContext.registerTool()`. There is no state and no network:
 * given an expression and a timezone it returns the next five run times.
 * Registration is a no-op in browsers without WebMCP.
 */
import { registerWebMcpTools, type WebMcpToolDefinition } from "@/lib/webmcp";
import { cronWarnings, describeCron, formatInZone, nextRuns, parseCron } from "./cron";

export type { WebMcpToolDefinition } from "@/lib/webmcp";

export const CRON_PREVIEW_TOOL_NAME = "preview_cron_next_runs";

export interface CronPreviewInput {
  expression?: unknown;
  timeZone?: unknown;
  count?: unknown;
}

export interface CronPreviewResult {
  expression: string;
  description: string;
  timeZone: string;
  nextRuns: Array<{ iso: string; local: string }>;
  warnings: string[];
  error?: string;
}

const MAX_RUNS = 5;

function errorResult(expression: string, timeZone: string, message: string): CronPreviewResult {
  return { expression, description: "", timeZone, nextRuns: [], warnings: [], error: message };
}

export function previewNextRuns(
  input: CronPreviewInput = {},
  now: Date = new Date(),
): CronPreviewResult {
  const rawExpression = typeof input.expression === "string" ? input.expression.trim() : "";
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  if (!rawExpression) {
    return errorResult(
      "",
      browserZone,
      'expression is required: provide a five-field cron expression such as "0 9 * * 1-5".',
    );
  }

  let timeZone = browserZone;
  if (input.timeZone !== undefined && input.timeZone !== "") {
    if (typeof input.timeZone !== "string") {
      return errorResult(
        rawExpression,
        timeZone,
        'timeZone must be an IANA timezone name such as "UTC" or "America/New_York".',
      );
    }
    try {
      timeZone = new Intl.DateTimeFormat("en-US", { timeZone: input.timeZone }).resolvedOptions()
        .timeZone;
    } catch {
      return errorResult(
        rawExpression,
        timeZone,
        `Invalid timeZone "${input.timeZone}": use an IANA name such as "UTC", "America/New_York" or "Asia/Kolkata", or omit it to use the browser timezone.`,
      );
    }
  }

  let count = MAX_RUNS;
  if (input.count !== undefined) {
    if (typeof input.count !== "number" || !Number.isFinite(input.count)) {
      return errorResult(rawExpression, timeZone, "count must be a number between 1 and 5.");
    }
    count = Math.min(MAX_RUNS, Math.max(1, Math.floor(input.count)));
  }

  const { parsed, error } = parseCron(rawExpression);
  if (error || !parsed) {
    return errorResult(
      rawExpression,
      timeZone,
      `Invalid cron expression: ${error ?? "could not parse."} Expected five fields: minute hour day-of-month month day-of-week.`,
    );
  }

  return {
    expression: rawExpression,
    description: describeCron(rawExpression),
    timeZone,
    nextRuns: nextRuns(rawExpression, now, count, timeZone).map((d) => ({
      iso: d.toISOString(),
      local: formatInZone(d, timeZone),
    })),
    warnings: cronWarnings(parsed),
  };
}

export function cronPreviewTool(): WebMcpToolDefinition {
  return {
    name: CRON_PREVIEW_TOOL_NAME,
    title: "Preview cron next runs",
    description:
      'Preview a five-field cron expression: returns a plain-English description and the next five run times in the given timezone. Use this to check when a schedule like "0 9 * * 1-5" will next fire. Read-only.',
    inputSchema: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description:
            'Five-field cron expression: minute hour day-of-month month day-of-week, for example "0 9 * * 1-5" or "*/15 * * * *". Aliases such as "@daily" are also accepted.',
        },
        timeZone: {
          type: "string",
          description:
            'IANA timezone name such as "UTC", "America/New_York" or "Asia/Kolkata". Defaults to the browser timezone.',
        },
        count: {
          type: "integer",
          minimum: 1,
          maximum: MAX_RUNS,
          default: MAX_RUNS,
          description: "How many of the next run times to return (1 to 5, default 5).",
        },
      },
      required: ["expression"],
    },
    outputSchema: {
      type: "object",
      properties: {
        expression: { type: "string" },
        description: { type: "string" },
        timeZone: { type: "string" },
        nextRuns: {
          type: "array",
          items: {
            type: "object",
            properties: {
              iso: { type: "string", description: "Run time as an ISO UTC timestamp." },
              local: {
                type: "string",
                description: "Run time formatted in the requested timezone.",
              },
            },
            required: ["iso", "local"],
          },
        },
        warnings: { type: "array", items: { type: "string" } },
        error: { type: "string" },
      },
      required: ["expression", "description", "timeZone", "nextRuns", "warnings"],
    },
    annotations: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: false },
    execute: async (input) => previewNextRuns(input ?? {}),
  };
}

/** Register the cron preview tool if the browser supports WebMCP. Never throws. */
export function registerCronPreviewTool(doc: Document = document): boolean {
  return registerWebMcpTools(doc, [cronPreviewTool()]);
}
