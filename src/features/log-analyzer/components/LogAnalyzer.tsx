import { useDeferredValue, useMemo, useRef, useState } from "react";
import {
  Button,
  CopyButton,
  Field,
  Input,
  Panel,
  Segmented,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import {
  LEVEL_ORDER,
  SAMPLE_LOGS,
  countByLevel,
  exportLogsJson,
  exportLogsText,
  filterLogs,
  parseLogs,
  topRepeated,
  type LogLevel,
} from "../utils/logs";

const RENDER_CAP = 300;

const LEVEL_STYLES: Record<LogLevel, string> = {
  ERROR: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  WARN: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  INFO: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  DEBUG: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  TRACE: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  UNKNOWN: "bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400",
};

export function LogAnalyzer() {
  const toast = useToast();
  const [text, setText] = useState(SAMPLE_LOGS);
  const deferredText = useDeferredValue(text);
  const [minLevel, setMinLevel] = useState<LogLevel>("TRACE");
  const [query, setQuery] = useState("");
  const [fromStr, setFromStr] = useState("");
  const [toStr, setToStr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const entries = useMemo(() => parseLogs(deferredText), [deferredText]);
  const counts = useMemo(() => countByLevel(entries), [entries]);
  const repeated = useMemo(() => topRepeated(entries, 8), [entries]);
  const filtered = useMemo(
    () =>
      filterLogs(entries, {
        minLevel,
        query,
        from: fromStr ? new Date(fromStr).getTime() : undefined,
        to: toStr ? new Date(toStr).getTime() : undefined,
      }),
    [entries, minLevel, query, fromStr, toStr],
  );

  const loadFile = async (f: File) => {
    setText(await f.text());
    toast(`Loaded ${f.name} (${f.size.toLocaleString()} bytes) — parsed locally.`);
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-start gap-2">
        <Field
          label="Minimum severity"
          hint="Unclassified lines always pass (they can't be proven below the floor)."
        >
          <Segmented
            label="Minimum severity"
            options={[
              { value: "TRACE", label: "All" },
              { value: "INFO", label: "Info+" },
              { value: "WARN", label: "Warn+" },
              { value: "ERROR", label: "Error" },
            ]}
            value={minLevel}
            onChange={(v) => setMinLevel(v as LogLevel)}
          />
        </Field>
        <Field label="Search messages">
          <Input
            aria-label="Search log messages"
            className="w-52"
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Field>
        <Field label="From (detected timestamps)">
          <Input
            type="datetime-local"
            aria-label="From timestamp"
            value={fromStr}
            onChange={(e) => setFromStr(e.target.value)}
          />
        </Field>
        <Field label="To">
          <Input
            type="datetime-local"
            aria-label="To timestamp"
            value={toStr}
            onChange={(e) => setToStr(e.target.value)}
          />
        </Field>
        {(fromStr || toStr) && (
          <Button
            variant="ghost"
            className="mt-5"
            onClick={() => {
              setFromStr("");
              setToStr("");
            }}
          >
            Clear range
          </Button>
        )}
        <span className="ml-auto mt-5 flex flex-wrap gap-1.5">
          <Button onClick={() => fileRef.current?.click()}>Import log file…</Button>
          <input
            ref={fileRef}
            type="file"
            accept=".log,.txt,.json,text/plain"
            className="hidden"
            aria-label="Import log file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadFile(f);
              e.target.value = "";
            }}
          />
          <Button
            variant="ghost"
            disabled={!filtered.length}
            onClick={() => downloadText("benchcrate-filtered.log", exportLogsText(filtered))}
          >
            Export .log
          </Button>
          <Button
            variant="ghost"
            disabled={!filtered.length}
            onClick={() =>
              downloadText("benchcrate-filtered.json", exportLogsJson(filtered), "application/json")
            }
          >
            Export JSON
          </Button>
          <CopyButton text={() => exportLogsText(filtered)} label="Copy filtered" />
        </span>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_17rem]">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel title="Log input">
            <TextArea
              monospace
              aria-label="Log input"
              rows={5}
              className="resize-y"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              placeholder="Paste logs (Spring Boot, Node, JSON lines, syslog…) — everything stays in this tab."
            />
            <p className="pt-1 text-xs text-zinc-400">
              {entries.length.toLocaleString()} lines parsed · {filtered.length.toLocaleString()}{" "}
              after filters
              {filtered.length > RENDER_CAP && ` · rendering first ${RENDER_CAP}`}
            </p>
          </Panel>

          <Panel
            title="Entries"
            actions={
              <span className="flex flex-wrap gap-1">
                {(Object.keys(counts) as LogLevel[])
                  .filter((l) => l !== "UNKNOWN")
                  .map((l) => (
                    <span
                      key={l}
                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${LEVEL_STYLES[l]}`}
                    >
                      {l} {counts[l]}
                    </span>
                  ))}
                {counts.UNKNOWN > 0 && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${LEVEL_STYLES.UNKNOWN}`}
                  >
                    UNKNOWN {counts.UNKNOWN}
                  </span>
                )}
              </span>
            }
          >
            <div className="overflow-auto">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <tbody>
                  {filtered.slice(0, RENDER_CAP).map((e) => (
                    <tr
                      key={e.line}
                      className={`border-b border-zinc-100 align-top dark:border-zinc-800 ${e.level === "ERROR" ? "bg-red-50/60 dark:bg-red-950/20" : ""}`}
                    >
                      <td className="w-12 px-1 py-1 text-right text-zinc-400">{e.line}</td>
                      <td className="w-24 px-1 py-1 whitespace-nowrap text-zinc-500">
                        {e.timestampRaw ?? "—"}
                      </td>
                      <td className="w-20 px-1 py-1">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${LEVEL_STYLES[e.level]}`}
                        >
                          {e.level}
                        </span>
                      </td>
                      <td className="min-w-0 px-1 py-1 break-words whitespace-pre-wrap">
                        {e.message}
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-2 py-8 text-center font-sans text-sm text-zinc-500"
                      >
                        No entries match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <Panel title="Repeated messages">
          {repeated.length === 0 ? (
            <p className="text-sm text-zinc-500">Nothing parsed yet — paste logs above.</p>
          ) : (
            <ul className="space-y-1">
              {repeated.map((r) => (
                <li key={r.message}>
                  <button
                    type="button"
                    onClick={() => setQuery(r.message.slice(0, 40))}
                    className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    title="Filter by this message"
                  >
                    <span className="shrink-0 rounded bg-zinc-200 px-1.5 py-0.5 font-mono text-[11px] font-semibold dark:bg-zinc-800">
                      {r.count}×
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px]" title={r.message}>
                      {r.message}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="pt-3 text-xs leading-relaxed text-zinc-500">
            Detection is heuristic: Spring/Node ISO lines, bracketed levels, syslog, and JSON logs
            are recognized; anything else is kept as UNKNOWN rather than dropped. Lowest severity
            shown: {LEVEL_ORDER[minLevel] >= 0 ? minLevel : "—"}.
          </p>
          <div className="pt-2">
            <Button variant="ghost" className="h-7 text-xs" onClick={() => setText(SAMPLE_LOGS)}>
              Reload sample logs
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
