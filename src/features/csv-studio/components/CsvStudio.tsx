import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  Field,
  IconButton,
  Input,
  Panel,
  Select,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import { csvToJson, filterRows, parseCsv, sortRows, toCsv, type CsvTable } from "../utils/csv";

const SAMPLE = `name,role,city,score
Ada Lovelace,Engineer,London,98
"Grabowski, Jan",Designer,New York,87
Priya Nair,Engineer,"Bengaluru, IN",91
`;

const PAGE = 200;

export function CsvStudio() {
  const toast = useToast();
  const [text, setText] = useState(SAMPLE);
  const [delimiter, setDelimiter] = useState("auto");
  const [table, setTable] = useState<CsvTable | undefined>(() => parseCsv(SAMPLE, "auto").table);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [query, setQuery] = useState("");
  const [filterCol, setFilterCol] = useState(0);
  const [filterText, setFilterText] = useState("");
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | undefined>();
  const [newCol, setNewCol] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const parse = (raw: string) => {
    const result = parseCsv(raw, delimiter);
    if (result.error) {
      setError(result.error);
      setTable(undefined);
    } else {
      setError("");
      setTable(result.table);
      setSort(undefined);
      toast(
        `Parsed ${result.table!.rows.length} rows (delimiter “${result.delimiter === "\t" ? "tab" : result.delimiter}”).`,
      );
    }
  };

  const loadFile = async (f: File) => {
    const raw = await f.text();
    setText(raw);
    const result = parseCsv(raw, delimiter);
    if (result.error) {
      setError(result.error);
      setTable(undefined);
    } else {
      setError("");
      setTable(result.table);
      setSort(undefined);
    }
  };

  const visible = useMemo(() => {
    if (!table) return [];
    let rows = filterRows(table.rows, query, filterCol, filterText);
    if (sort) rows = sortRows(rows, sort.col, sort.dir);
    return rows;
  }, [table, query, filterCol, filterText, sort]);

  const toggleSort = (col: number) =>
    setSort((s) => (s?.col === col ? { col, dir: (s.dir * -1) as 1 | -1 } : { col, dir: 1 }));

  const jsonText = useMemo(() => (table ? JSON.stringify(csvToJson(table), null, 2) : ""), [table]);
  const csvText = useMemo(
    () => (table ? toCsv(table, delimiter === "auto" ? "," : delimiter) : ""),
    [table, delimiter],
  );

  return (
    <div
      className={`flex h-full flex-col gap-3 overflow-auto p-3 md:p-4 ${dragOver ? "bg-blue-50 dark:bg-blue-950/20" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void loadFile(f);
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3">
        <Panel
          title="CSV input — paste, drop a file, or pick one"
          actions={
            <>
              <Button onClick={() => fileRef.current?.click()}>Import file…</Button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                className="hidden"
                aria-label="Import CSV file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void loadFile(f);
                  e.target.value = "";
                }}
              />
              <Button variant="primary" onClick={() => parse(text)}>
                Parse
              </Button>
            </>
          }
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-start gap-2">
              <Field label="Delimiter" hint="Auto-detect counts fields outside quotes.">
                <Select
                  aria-label="CSV delimiter"
                  className="w-44"
                  value={delimiter}
                  onChange={(e) => setDelimiter(e.target.value)}
                >
                  <option value="auto">Auto-detect</option>
                  <option value=",">Comma</option>
                  <option value=";">Semicolon</option>
                  <option value={"\t"}>Tab</option>
                  <option value="|">Pipe</option>
                </Select>
              </Field>
              <span className="mt-6 text-xs text-zinc-400">
                {text.length.toLocaleString()} chars · first row is treated as the header
              </span>
            </div>
            <TextArea
              monospace
              rows={5}
              aria-label="CSV input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              placeholder='name,city&#10;"Ada, A.",London'
            />
          </div>
        </Panel>

        {error && (
          <ErrorNotice message={`${error} Check for an unclosed quote or a missing delimiter.`} />
        )}

        {!table ? (
          <EmptyState
            title="No table yet"
            hint="Import or paste CSV above and choose Parse — or drop a .csv file anywhere on this page."
          />
        ) : (
          <>
            <div className="flex flex-wrap items-start gap-2">
              <Field label="Search all columns">
                <Input
                  aria-label="Search rows"
                  className="w-52"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search…"
                />
              </Field>
              <Field label="Filter column">
                <Select
                  aria-label="Filter column"
                  className="w-44"
                  value={filterCol}
                  onChange={(e) => setFilterCol(Number(e.target.value))}
                >
                  {table.headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h || `column ${i + 1}`}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Contains">
                <Input
                  aria-label="Column filter text"
                  className="w-40"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter…"
                />
              </Field>
              <span className="mt-6 text-xs text-zinc-400">
                {visible.length.toLocaleString()} of {table.rows.length.toLocaleString()} rows ·{" "}
                {table.headers.length} columns
                {visible.length > PAGE && ` · rendering first ${PAGE}`}
              </span>
              <span className="ml-auto mt-5 flex flex-wrap gap-1.5">
                <CopyButton text={csvText} label="Copy CSV" />
                <CopyButton text={jsonText} label="Copy JSON" />
                <Button
                  variant="ghost"
                  disabled={!table}
                  onClick={() => downloadText("benchcrate.csv", csvText, "text/csv")}
                >
                  Download CSV
                </Button>
                <Button
                  variant="ghost"
                  disabled={!table}
                  onClick={() => downloadText("benchcrate.json", jsonText, "application/json")}
                >
                  Download JSON
                </Button>
              </span>
            </div>

            <Panel title="Table — click a header to sort; headers are editable">
              <div className="overflow-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr>
                      {table.headers.map((h, ci) => (
                        <th
                          key={ci}
                          className="border-b border-zinc-200 px-2 py-1.5 align-bottom dark:border-zinc-800"
                        >
                          <div className="flex items-center gap-1">
                            <Input
                              aria-label={`Column ${ci + 1} name`}
                              className="h-7 min-w-20 font-medium"
                              value={h}
                              onChange={(e) =>
                                setTable({
                                  ...table,
                                  headers: table.headers.map((x, i) =>
                                    i === ci ? e.target.value : x,
                                  ),
                                })
                              }
                            />
                            <button
                              type="button"
                              onClick={() => toggleSort(ci)}
                              aria-label={`Sort by ${h || ci + 1}`}
                              className="rounded p-1 text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
                            >
                              {sort?.col === ci ? (
                                sort.dir === 1 ? (
                                  <ArrowUp size={13} />
                                ) : (
                                  <ArrowDown size={13} />
                                )
                              ) : (
                                <ArrowUp size={13} className="opacity-40" />
                              )}
                            </button>
                            <IconButton
                              label={`Remove column ${h || ci + 1}`}
                              onClick={() =>
                                setTable({
                                  headers: table.headers.filter((_, i) => i !== ci),
                                  rows: table.rows.map((r) => r.filter((_, i) => i !== ci)),
                                })
                              }
                            >
                              <X size={13} />
                            </IconButton>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(0, PAGE).map((row, ri) => (
                      <tr
                        key={ri}
                        className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                      >
                        {row.map((cell, ci) => (
                          <td key={ci} className="max-w-56 px-2 py-1">
                            <span className="block truncate" title={cell}>
                              {cell}
                            </span>
                          </td>
                        ))}
                        <td className="w-8 px-1 py-1">
                          <IconButton
                            label={`Remove row ${ri + 1}`}
                            onClick={() => {
                              const target = visible[ri];
                              setTable({
                                ...table,
                                rows: table.rows.filter(
                                  (r) =>
                                    r !== target ||
                                    table.rows.indexOf(r) !== table.rows.indexOf(target),
                                ),
                              });
                            }}
                          >
                            <X size={13} />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                    {visible.length === 0 && (
                      <tr>
                        <td
                          colSpan={table.headers.length + 1}
                          className="px-2 py-6 text-center text-sm text-zinc-500"
                        >
                          No rows match the current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Input
                  aria-label="New column name"
                  className="w-44"
                  placeholder="New column name"
                  value={newCol}
                  onChange={(e) => setNewCol(e.target.value)}
                />
                <Button
                  disabled={!newCol.trim()}
                  onClick={() => {
                    setTable({
                      headers: [...table.headers, newCol.trim()],
                      rows: table.rows.map((r) => [...r, ""]),
                    });
                    setNewCol("");
                  }}
                >
                  Add column
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    setTable({ ...table, rows: [...table.rows, table.headers.map(() => "")] })
                  }
                >
                  Add empty row
                </Button>
              </div>
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}
