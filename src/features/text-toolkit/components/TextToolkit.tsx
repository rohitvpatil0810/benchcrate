import { useMemo, useState } from "react";
import {
  Button,
  CopyButton,
  EmptyState,
  Field,
  Input,
  KeyValue,
  Panel,
  TextArea,
} from "@/components/common/ui";
import { cx } from "@/lib/browser";
import { diffLines, findReplace, lineOps, textStats, type LineOpName } from "../utils/text";

const GROUPS: Array<{ title: string; ops: Array<[LineOpName, string]> }> = [
  {
    title: "Lines",
    ops: [
      ["sortAsc", "Sort A→Z"],
      ["sortDesc", "Sort Z→A"],
      ["sortNatural", "Natural sort"],
      ["dedupe", "Remove duplicates"],
      ["dedupeSorted", "Dedupe + sort"],
      ["removeBlank", "Remove blank lines"],
      ["reverseLines", "Reverse lines"],
    ],
  },
  {
    title: "Whitespace",
    ops: [
      ["trimLines", "Trim each line"],
      ["trimTrailing", "Trim trailing"],
      ["collapseSpaces", "Collapse spaces"],
    ],
  },
  {
    title: "Case",
    ops: [
      ["uppercase", "UPPER"],
      ["lowercase", "lower"],
      ["titleCase", "Title Case"],
      ["camelCase", "camelCase"],
      ["snakeCase", "snake_case"],
      ["kebabCase", "kebab-case"],
    ],
  },
  {
    title: "Numbering",
    ops: [
      ["addLineNumbers", "Add line numbers"],
      ["removeLineNumbers", "Remove line numbers"],
      ["reverseChars", "Reverse characters"],
    ],
  },
];

export function TextToolkit() {
  const [text, setText] = useState("banana\nApple\nbanana\n\n  cherry pie  \nApple");
  const [second, setSecond] = useState("banana\nApple\ncherry tart");
  const [compare, setCompare] = useState(false);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);

  const stats = useMemo(() => textStats(text), [text]);
  const diff = useMemo(() => (compare ? diffLines(text, second) : []), [compare, text, second]);
  const tooBig = compare && (text.split("\n").length > 2000 || second.split("\n").length > 2000);

  const apply = (op: LineOpName) => setText(lineOps[op](text));

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={compare ? "primary" : "secondary"}
          onClick={() => setCompare((c) => !c)}
          aria-pressed={compare}
        >
          Compare with second text
        </Button>
        <CopyButton text={text} label="Copy working text" />
        <Button variant="ghost" onClick={() => setText("")}>
          Clear
        </Button>
        <span className="text-xs text-zinc-400">
          Operations rewrite the working text — copy it first if you need the original.
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <fieldset
            key={g.title}
            className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-200 px-2 py-1.5 dark:border-zinc-800"
          >
            <legend className="px-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
              {g.title}
            </legend>
            {g.ops.map(([op, label]) => (
              <Button
                key={op}
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => apply(op)}
              >
                {label}
              </Button>
            ))}
          </fieldset>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_17rem]">
        <div className="flex min-h-0 flex-col gap-3">
          <div className={cx("grid min-h-0 flex-1 gap-3", compare && "lg:grid-cols-2")}>
            <Panel title="Text A (working)" actions={<CopyButton text={text} label="Copy" />}>
              <TextArea
                monospace
                aria-label="Working text"
                className="h-full min-h-48 resize-none"
                value={text}
                onChange={(e) => setText(e.target.value)}
                spellCheck={false}
              />
            </Panel>
            {compare && (
              <Panel title="Text B" actions={<CopyButton text={second} label="Copy" />}>
                <TextArea
                  monospace
                  aria-label="Second text for comparison"
                  className="h-full min-h-48 resize-none"
                  value={second}
                  onChange={(e) => setSecond(e.target.value)}
                  spellCheck={false}
                />
              </Panel>
            )}
          </div>

          <Panel title={compare ? "Line diff (A → B)" : "Find & replace"}>
            {compare ? (
              tooBig ? (
                <p className="text-sm text-amber-600">
                  Texts are too large for line diff (limit 2,000 lines each).
                </p>
              ) : diff.length === 0 ||
                (diff.length === 1 && diff[0].type === "context" && diff[0].text === "") ? (
                <EmptyState title="Both texts are empty" />
              ) : (
                <pre
                  aria-label="Line diff"
                  className="max-h-64 overflow-auto font-mono text-xs leading-5"
                >
                  {diff.map((d, i) => (
                    <div
                      key={i}
                      className={cx(
                        "flex gap-2 px-1",
                        d.type === "added" &&
                          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
                        d.type === "removed" &&
                          "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200",
                      )}
                    >
                      <span className="w-6 shrink-0 text-right text-zinc-400">{d.aLine ?? ""}</span>
                      <span className="w-6 shrink-0 text-right text-zinc-400">{d.bLine ?? ""}</span>
                      <span aria-hidden>
                        {d.type === "added" ? "+" : d.type === "removed" ? "−" : " "}
                      </span>
                      <span className="break-all whitespace-pre-wrap">{d.text || " "}</span>
                    </div>
                  ))}
                </pre>
              )
            ) : (
              <div className="flex flex-wrap items-start gap-2">
                <Field label="Find">
                  <Input
                    aria-label="Find text"
                    className="w-48 font-mono"
                    value={find}
                    onChange={(e) => setFind(e.target.value)}
                  />
                </Field>
                <Field label="Replace with">
                  <Input
                    aria-label="Replacement text"
                    className="w-48 font-mono"
                    value={replace}
                    onChange={(e) => setReplace(e.target.value)}
                  />
                </Field>
                <label className="mt-5 flex h-8 items-center gap-1.5 text-[13px]">
                  <input
                    type="checkbox"
                    checked={caseSensitive}
                    onChange={(e) => setCaseSensitive(e.target.checked)}
                  />{" "}
                  Case-sensitive
                </label>
                <Button
                  className="mt-5"
                  disabled={!find}
                  onClick={() => setText(findReplace(text, find, replace, caseSensitive))}
                >
                  Replace all
                </Button>
                {find && (
                  <span className="mt-6 text-xs text-zinc-400">
                    {text.toLowerCase().split(find.toLowerCase()).length - 1} occurrence(s)
                  </span>
                )}
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Counts">
          <dl>
            <KeyValue label="Characters" value={stats.chars} mono={false} />
            <KeyValue label="Without whitespace" value={stats.charsNoSpaces} mono={false} />
            <KeyValue label="Words" value={stats.words} mono={false} />
            <KeyValue label="Lines" value={stats.lines} mono={false} />
            <KeyValue label="Sentences" value={stats.sentences} mono={false} />
            <KeyValue label="UTF-8 bytes" value={stats.bytes} mono={false} />
            <KeyValue label="Reading time" value={`~${stats.readingMinutes} min`} mono={false} />
          </dl>
          <div className="mt-3 flex flex-col gap-1.5">
            <Button variant="ghost" onClick={() => setText(second)}>
              Copy B into working text (when comparing)
            </Button>
            <Button variant="ghost" onClick={() => setSecond(text)}>
              Copy A into B
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
