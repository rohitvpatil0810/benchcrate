import { useMemo, useState, type ReactNode } from "react";
import {
  Button,
  CopyButton,
  ErrorNotice,
  Field,
  Panel,
  Select,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import {
  SAMPLE_SQL,
  formatSql,
  isSqlKeyword,
  minifySql,
  tokenizeSql,
  validateSql,
  type KeywordCase,
  type SqlDialect,
} from "../utils/sql";

const DIALECTS: Array<{ value: SqlDialect; label: string }> = [
  { value: "postgresql", label: "PostgreSQL" },
  { value: "mysql", label: "MySQL" },
  { value: "sqlite", label: "SQLite" },
  { value: "transactsql", label: "SQL Server (T-SQL)" },
  { value: "standard", label: "Standard SQL" },
];

function Highlighted({ sql }: { sql: string }) {
  const nodes: ReactNode[] = [];
  tokenizeSql(sql).forEach((t, i) => {
    const cls =
      t.kind === "comment"
        ? "text-zinc-400 italic"
        : t.kind === "string"
          ? "text-emerald-700 dark:text-emerald-400"
          : t.kind === "number"
            ? "text-amber-700 dark:text-amber-400"
            : t.kind === "word" && isSqlKeyword(t.text)
              ? "font-semibold text-blue-700 dark:text-blue-300"
              : undefined;
    nodes.push(
      cls ? (
        <span key={i} className={cls}>
          {t.text}
        </span>
      ) : (
        <span key={i}>{t.text}</span>
      ),
    );
  });
  return (
    <pre
      aria-label="Formatted SQL with syntax highlighting"
      className="overflow-auto font-mono text-xs leading-relaxed whitespace-pre"
    >
      {nodes}
    </pre>
  );
}

export function SqlStudio() {
  const toast = useToast();
  const [input, setInput] = useState(SAMPLE_SQL);
  const [dialect, setDialect] = useState<SqlDialect>("postgresql");
  const [indent, setIndent] = useState<"2" | "4" | "tab">("2");
  const [keywordCase, setKeywordCase] = useState<KeywordCase>("upper");
  const [linesBetween, setLinesBetween] = useState("1");

  const problems = useMemo(() => validateSql(input), [input]);

  const { output, error } = useMemo(() => {
    try {
      return {
        output: formatSql(input, {
          dialect,
          tabWidth: indent === "tab" ? 2 : Number(indent),
          useTabs: indent === "tab",
          keywordCase,
          linesBetweenQueries: Number(linesBetween),
        }),
        error: "",
      };
    } catch (e) {
      return { output: "", error: e instanceof Error ? e.message : "Formatting failed." };
    }
  }, [input, dialect, indent, keywordCase, linesBetween]);

  const act = (fn: () => string, msg: string) => {
    try {
      setInput(fn());
      toast(msg);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Operation failed.", "err");
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Dialect">
          <Select
            aria-label="SQL dialect"
            className="w-44"
            value={dialect}
            onChange={(e) => setDialect(e.target.value as SqlDialect)}
          >
            {DIALECTS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Indent">
          <Select
            aria-label="Indentation"
            className="w-32"
            value={indent}
            onChange={(e) => setIndent(e.target.value as typeof indent)}
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
            <option value="tab">Tab</option>
          </Select>
        </Field>
        <Field label="Keyword case">
          <Select
            aria-label="Keyword case"
            className="w-36"
            value={keywordCase}
            onChange={(e) => setKeywordCase(e.target.value as KeywordCase)}
          >
            <option value="upper">UPPERCASE</option>
            <option value="lower">lowercase</option>
            <option value="preserve">Preserve</option>
          </Select>
        </Field>
        <Field label="Lines between queries">
          <Select
            aria-label="Lines between queries"
            className="w-24"
            value={linesBetween}
            onChange={(e) => setLinesBetween(e.target.value)}
          >
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </Select>
        </Field>
        <span className="ml-auto flex flex-wrap gap-1.5 pb-0.5">
          <Button
            variant="ghost"
            onClick={() => act(() => minifySql(input), "Minified (comments removed).")}
          >
            Minify
          </Button>
          <Button
            variant="ghost"
            disabled={!output}
            onClick={() => downloadText("query.sql", output, "application/sql")}
          >
            Download .sql
          </Button>
          <CopyButton text={output} label="Copy formatted" />
        </span>
      </div>

      {problems.length > 0 && <ErrorNotice message={`Syntax check: ${problems.join(" ")}`} />}
      {error && <ErrorNotice message={`Formatter error: ${error}`} />}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Panel
          title="SQL input"
          actions={
            <Button variant="ghost" className="h-7 text-xs" onClick={() => setInput(SAMPLE_SQL)}>
              Sample
            </Button>
          }
        >
          <TextArea
            monospace
            aria-label="SQL input"
            className="h-full min-h-56 resize-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder="SELECT …"
          />
          <p className="pt-2 text-xs text-zinc-400">
            {input.length.toLocaleString()} chars · Editing utility only — Benchcrate never executes
            SQL.
          </p>
        </Panel>
        <Panel title="Formatted" actions={<CopyButton text={output} label="Copy" />}>
          {output ? (
            <Highlighted sql={output} />
          ) : (
            <p className="text-sm text-zinc-500">
              Formatted output appears here once the query parses.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
