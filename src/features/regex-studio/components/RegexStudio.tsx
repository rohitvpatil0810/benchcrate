import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  Field,
  Input,
  Panel,
  TextArea,
} from "@/components/common/ui";
import { useToast } from "@/app/toast";
import { allRecords, deleteRecord, putRecord, uid, type StoredRecord } from "@/storage/db";
import { EXAMPLES, FLAG_INFO, explainRegex, findMatches, replacementPreview } from "../utils/regex";

function Highlighted({
  text,
  spans,
}: {
  text: string;
  spans: Array<{ index: number; full: string }>;
}) {
  const nodes: ReactNode[] = [];
  let last = 0;
  spans.forEach((s, i) => {
    if (s.index < last) return;
    if (s.index > last) nodes.push(text.slice(last, s.index));
    nodes.push(
      <mark key={i} className="rounded-sm bg-amber-200 px-0.5 text-inherit dark:bg-amber-500/40">
        {text.slice(s.index, s.index + s.full.length)}
      </mark>,
    );
    last = s.index + s.full.length;
  });
  if (last < text.length) nodes.push(text.slice(last));
  return (
    <pre
      aria-label="Test text with matches highlighted"
      className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words"
    >
      {nodes}
    </pre>
  );
}

export function RegexStudio() {
  const toast = useToast();
  const [pattern, setPattern] = useState(String.raw`[\w.+-]+@[\w-]+\.[\w.-]+`);
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState(
    "Contact ana@example.com or bob@test.co.uk — no mail for the bot.",
  );
  const [replacement, setReplacement] = useState("[email]");
  const [saved, setSaved] = useState<StoredRecord[]>([]);

  const { matches, error } = useMemo(
    () => findMatches(pattern, flags, text),
    [pattern, flags, text],
  );
  const replaced = useMemo(
    () => replacementPreview(pattern, flags, text, replacement),
    [pattern, flags, text, replacement],
  );
  const explanation = useMemo(() => explainRegex(pattern), [pattern]);

  useEffect(() => {
    allRecords<StoredRecord>("regex-saved")
      .then(setSaved)
      .catch(() => setSaved([]));
  }, []);

  const toggleFlag = (f: string) =>
    setFlags((cur) => (cur.includes(f) ? cur.replace(f, "") : cur + f));

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto flex max-w-6xl flex-col gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-64 flex-1">
            <Field label="Pattern" error={error}>
              <Input
                className="font-mono"
                aria-label="Regular expression pattern"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                spellCheck={false}
              />
            </Field>
          </div>
          <fieldset className="flex items-center gap-1 pb-0.5">
            <legend className="sr-only">Flags</legend>
            {FLAG_INFO.map(({ flag, label }) => (
              <label
                key={flag}
                title={label}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-zinc-300 px-2 py-1.5 text-xs font-mono dark:border-zinc-700"
              >
                <input
                  type="checkbox"
                  checked={flags.includes(flag)}
                  onChange={() => toggleFlag(flag)}
                  aria-label={`Flag ${flag}: ${label}`}
                />
                {flag}
              </label>
            ))}
          </fieldset>
          <div className="flex gap-1.5 pb-0.5">
            <Button
              onClick={async () => {
                try {
                  await putRecord({
                    id: uid(),
                    kind: "regex-saved",
                    createdAt: Date.now(),
                    pattern,
                    flags,
                  });
                  setSaved(await allRecords<StoredRecord>("regex-saved"));
                  toast("Pattern saved locally.");
                } catch {
                  toast("Could not save pattern.", "err");
                }
              }}
            >
              Save pattern
            </Button>
            {saved.length > 0 && (
              <>
                <select
                  aria-label="Saved patterns"
                  className="hex-select h-8 cursor-pointer rounded-md border border-zinc-300 bg-white pr-8 pl-2 text-[13px] hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500"
                  defaultValue=""
                  onChange={(e) => {
                    const r = saved.find((s) => s.id === e.target.value);
                    if (r) {
                      setPattern(String(r.pattern ?? ""));
                      setFlags(String(r.flags ?? "g"));
                    }
                  }}
                >
                  <option value="">Load saved…</option>
                  {saved.map((s) => (
                    <option key={s.id} value={s.id}>
                      {String(s.pattern ?? "").slice(0, 40)}
                    </option>
                  ))}
                </select>
                <Button
                  variant="danger"
                  onClick={async () => {
                    await deleteRecord(saved[0].id).catch(() => undefined);
                    setSaved(await allRecords<StoredRecord>("regex-saved").catch(() => []));
                  }}
                >
                  Delete last
                </Button>
              </>
            )}
          </div>
        </div>

        {error && (
          <ErrorNotice
            message={`Invalid pattern: ${error} Fix the pattern — matches update live.`}
          />
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            Examples
          </span>
          {EXAMPLES.map((ex) => (
            <Button
              key={ex.name}
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => {
                setPattern(ex.pattern);
                setFlags(ex.flags);
                setText(ex.test);
              }}
            >
              {ex.name}
            </Button>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title={`Test text — ${matches.length} match${matches.length === 1 ? "" : "es"}`}
            actions={<CopyButton text={text} label="Copy" />}
          >
            <TextArea
              monospace
              rows={6}
              aria-label="Test text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
            />
            <div className="mt-3 rounded-md border border-zinc-100 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/40">
              <Highlighted
                text={text}
                spans={matches.map((m) => ({ index: m.index, full: m.full }))}
              />
            </div>
          </Panel>

          <Panel title="Matches & capture groups">
            {matches.length === 0 ? (
              <EmptyState
                title="No matches"
                hint="Try a broader pattern, or check the flags (i for case-insensitive)."
              />
            ) : (
              <div className="overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-zinc-400">
                      <th className="py-1 pr-2 font-medium">#</th>
                      <th className="py-1 pr-2 font-medium">Match</th>
                      <th className="py-1 pr-2 font-medium">Line:col</th>
                      <th className="py-1 font-medium">Groups</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.map((m, i) => (
                      <tr
                        key={i}
                        className="border-t border-zinc-100 align-top dark:border-zinc-800"
                      >
                        <td className="py-1.5 pr-2 text-zinc-400">{i + 1}</td>
                        <td className="py-1.5 pr-2 font-mono break-all">{m.full || "(empty)"}</td>
                        <td className="py-1.5 pr-2 font-mono text-zinc-500">
                          {m.line}:{m.column}
                        </td>
                        <td className="py-1.5 font-mono break-all">
                          {m.groups.length === 0 && Object.keys(m.named).length === 0 ? (
                            <span className="text-zinc-400">—</span>
                          ) : (
                            <>
                              {m.groups.map((g, gi) => (
                                <span key={gi} className="mr-2">
                                  ${gi + 1}={JSON.stringify(g)}
                                </span>
                              ))}
                              {Object.entries(m.named).map(([k, v]) => (
                                <span key={k} className="mr-2">
                                  {k}={JSON.stringify(v)}
                                </span>
                              ))}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title="Replacement preview"
            actions={<CopyButton text={replaced.result} label="Copy result" />}
          >
            <div className="space-y-2">
              <Field
                label="Replacement"
                hint="Use $1, $2 for groups, $& for whole match, $$ for a literal $."
              >
                <Input
                  className="font-mono"
                  aria-label="Replacement string"
                  value={replacement}
                  onChange={(e) => setReplacement(e.target.value)}
                />
              </Field>
              <TextArea
                monospace
                readOnly
                rows={4}
                aria-label="Replacement result"
                value={replaced.result}
              />
              {replaced.error && <ErrorNotice message={replaced.error} />}
            </div>
          </Panel>
          <Panel title="Pattern explanation">
            {pattern ? (
              <ul className="space-y-1 text-[13px]">
                {explanation.map((e, i) => (
                  <li key={i} className="flex gap-2">
                    <code className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                      {e.token}
                    </code>
                    <span className="text-zinc-600 dark:text-zinc-300">{e.meaning}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Enter a pattern" hint="A token-by-token reading appears here." />
            )}
            <p className="mt-3 text-xs text-zinc-400">
              Heuristic for common tokens — verify semantics against MDN for lookarounds,
              backreferences and lazy quantifiers.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
