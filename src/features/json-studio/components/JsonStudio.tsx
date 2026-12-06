import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  Field,
  Input,
  Panel,
  Segmented,
  Select,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import { allRecords, deleteRecord, putRecord, uid, type StoredRecord } from "@/storage/db";
import {
  SAMPLE_JSON,
  diffJson,
  formatJson,
  jsonPathQuery,
  minifyJson,
  parseJson,
} from "../utils/json";
import { JsonTree } from "@/components/editor/JsonTree";

type Mode = "formatted" | "tree" | "diff" | "path";

function highlightJson(code: string): ReactNode[] {
  const re =
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) parts.push(code.slice(last, m.index));
    const cls =
      m[3] !== undefined
        ? "text-violet-700 dark:text-violet-300"
        : m[1] && code[re.lastIndex] === ":"
          ? ""
          : m[1]
            ? m[4]
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-blue-700 dark:text-blue-300"
            : "text-amber-700 dark:text-amber-400";
    // key detection: string followed by colon
    const isKey = m[1] && code.slice(re.lastIndex).match(/^\s*:/);
    parts.push(
      <span key={i++} className={isKey ? "text-sky-800 dark:text-sky-300" : cls}>
        {m[0]}
      </span>,
    );
    last = re.lastIndex;
  }
  if (last < code.length) parts.push(code.slice(last));
  return parts;
}

export function JsonStudio() {
  const toast = useToast();
  const [input, setInput] = useState(SAMPLE_JSON);
  const [second, setSecond] = useState(
    '{\n  "project": "benchcrate",\n  "version": "0.2.0",\n  "extra": true\n}',
  );
  const [mode, setMode] = useState<Mode>("formatted");
  const [indent, setIndent] = useState<"2" | "4" | "tab">("2");
  const [query, setQuery] = useState("$.features[*]");
  const [docName, setDocName] = useState("Untitled JSON");
  const [saved, setSaved] = useState<StoredRecord[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseJson(input), [input]);
  const parsed2 = useMemo(() => parseJson(second), [second]);
  const indentVal = indent === "tab" ? "\t" : Number(indent);
  const formatted = parsed.value ? formatJson(parsed.value, indentVal as 2 | 4 | "\t") : "";
  const highlighted = useMemo(() => highlightJson(formatted), [formatted]);
  const results = useMemo(
    () => (parsed.value && mode === "path" ? jsonPathQuery(parsed.value, query) : []),
    [parsed.value, query, mode],
  );
  const diffs = useMemo(
    () => (parsed.value && parsed2.value ? diffJson(parsed.value, parsed2.value) : []),
    [parsed.value, parsed2.value],
  );

  useEffect(() => {
    allRecords<StoredRecord>("json-doc")
      .then(setSaved)
      .catch(() => setSaved([]));
  }, []);

  const saveDoc = async () => {
    try {
      await putRecord({
        id: uid(),
        kind: "json-doc",
        createdAt: Date.now(),
        name: docName || "Untitled",
        text: input,
      });
      setSaved(await allRecords<StoredRecord>("json-doc"));
      toast("Document saved locally.");
    } catch {
      toast("Could not save — IndexedDB unavailable or full.", "err");
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="JSON view"
          options={[
            { value: "formatted", label: "Formatted" },
            { value: "tree", label: "Tree" },
            { value: "diff", label: "Diff" },
            { value: "path", label: "JSONPath" },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Select
          aria-label="Indent"
          className="w-28"
          value={indent}
          onChange={(e) => setIndent(e.target.value as typeof indent)}
        >
          <option value="2">2 spaces</option>
          <option value="4">4 spaces</option>
          <option value="tab">Tab</option>
        </Select>
        <span className="flex items-center gap-1.5 text-xs" role="status">
          {parsed.ok ? (
            <>
              <CheckCircle2 size={14} className="text-emerald-600" aria-hidden />
              <span className="text-emerald-700 dark:text-emerald-400">Valid JSON</span>
            </>
          ) : (
            <>
              <XCircle size={14} className="text-red-500" aria-hidden />
              <span className="text-red-600 dark:text-red-400">Invalid</span>
            </>
          )}
        </span>
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Button onClick={() => setInput(SAMPLE_JSON)}>Sample</Button>
          <Button onClick={() => fileRef.current?.click()}>Import file</Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Import JSON file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setInput(await f.text());
              e.target.value = "";
            }}
          />
          <Button
            variant="ghost"
            disabled={!parsed.ok}
            onClick={() => parsed.value && setInput(minifyJson(parsed.value))}
          >
            Minify
          </Button>
          <Button
            variant="ghost"
            disabled={!parsed.ok}
            onClick={() => downloadText("benchcrate.json", formatted, "application/json")}
          >
            Export
          </Button>
          <CopyButton text={formatted} label="Copy formatted" />
        </span>
      </div>

      {!parsed.ok && (
        <ErrorNotice
          message={`Could not parse: ${parsed.error} Fix the input and Benchcrate will re-validate as you type.`}
        />
      )}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Panel
          title={mode === "diff" ? "JSON A" : "Input"}
          actions={<CopyButton text={input} label="Copy" />}
        >
          <TextArea
            monospace
            aria-label="JSON input"
            className="h-full min-h-56 resize-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder='Paste JSON, e.g. {"hello":"world"}'
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Input
              aria-label="Saved document name"
              className="w-44"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
            />
            <Button onClick={saveDoc}>Save locally</Button>
            {saved.length > 0 && (
              <Select
                aria-label="Saved documents"
                className="w-48"
                defaultValue=""
                onChange={async (e) => {
                  const rec = saved.find((s) => s.id === e.target.value);
                  if (rec) {
                    setInput(String(rec.text ?? ""));
                    setDocName(String(rec.name ?? ""));
                  }
                }}
              >
                <option value="">Load saved…</option>
                {saved.map((s) => (
                  <option key={s.id} value={s.id}>
                    {String(s.name ?? "Untitled")}
                  </option>
                ))}
              </Select>
            )}
            {saved.length > 0 && (
              <Button
                variant="danger"
                onClick={async () => {
                  const last = saved[0];
                  await deleteRecord(last.id).catch(() => undefined);
                  setSaved(await allRecords<StoredRecord>("json-doc").catch(() => []));
                  toast("Deleted most recent saved document.");
                }}
              >
                Delete last saved
              </Button>
            )}
            <span className="text-xs text-zinc-400">
              {input.length} chars · {input ? input.split("\n").length : 0} lines
            </span>
          </div>
        </Panel>

        {mode === "diff" ? (
          <Panel
            title="JSON B — differences from A"
            actions={<CopyButton text={second} label="Copy" />}
          >
            <TextArea
              monospace
              aria-label="Second JSON for diff"
              className="h-56 resize-none lg:h-1/2"
              value={second}
              onChange={(e) => setSecond(e.target.value)}
              spellCheck={false}
            />
            <div className="mt-3">
              {!parsed2.ok ? (
                <ErrorNotice message={`Second document is invalid: ${parsed2.error}`} />
              ) : diffs.length === 0 ? (
                <p className="text-sm text-emerald-700 dark:text-emerald-400">
                  No differences — documents are identical.
                </p>
              ) : (
                <ul className="space-y-1 font-mono text-xs">
                  {diffs.map((d, i) => (
                    <li
                      key={i}
                      className="flex flex-wrap items-baseline gap-2 rounded border border-zinc-100 px-2 py-1.5 dark:border-zinc-800"
                    >
                      <span
                        className={
                          d.type === "added"
                            ? "text-emerald-600"
                            : d.type === "removed"
                              ? "text-red-500"
                              : "text-amber-600"
                        }
                      >
                        {d.type}
                      </span>
                      <span className="text-zinc-700 dark:text-zinc-300">{d.path}</span>
                      <span className="text-zinc-500">
                        {d.before !== undefined ? JSON.stringify(d.before) : "—"} →{" "}
                        {d.after !== undefined ? JSON.stringify(d.after) : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        ) : (
          <Panel
            title={mode === "tree" ? "Tree" : mode === "path" ? "JSONPath results" : "Formatted"}
            actions={
              mode === "formatted" ? <CopyButton text={formatted} label="Copy" /> : undefined
            }
          >
            {mode === "path" && (
              <div className="mb-3 space-y-2">
                <Field label="JSONPath query" hint="Try $.features[*], $.meta.local or $..name">
                  <Input
                    className="font-mono"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="JSONPath query"
                  />
                </Field>
              </div>
            )}
            {!parsed.ok ? (
              <EmptyState title="No valid JSON to show" hint="Fix the parse error on the left." />
            ) : mode === "tree" ? (
              <JsonTree value={parsed.value!} />
            ) : mode === "path" ? (
              results.length === 0 ? (
                <EmptyState title="No matches" hint="Check the query syntax, e.g. $.a[0].b" />
              ) : (
                <ul className="space-y-1.5 font-mono text-xs">
                  {results.map((r, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-2 rounded border border-zinc-100 px-2 py-1.5 dark:border-zinc-800"
                    >
                      <span className="break-all">{JSON.stringify(r)}</span>
                      <CopyButton
                        text={JSON.stringify(r)}
                        className="h-6 shrink-0 px-1.5 text-[11px]"
                      />
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <pre
                aria-label="Formatted JSON"
                className="overflow-auto font-mono text-xs leading-relaxed whitespace-pre"
              >
                {highlighted}
              </pre>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}
