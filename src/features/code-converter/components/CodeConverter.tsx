import { useMemo, useState } from "react";
import {
  Button,
  CopyButton,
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
import { CODE_EXT, generateCode, toPascal, type CodeTarget } from "../utils/codegen";

const SAMPLE = `{
  "id": 7,
  "name": "Ada",
  "created_at": "2026-01-15T10:30:00Z",
  "tags": ["admin", "owner"],
  "address": { "city": "London", "zip": "E1" },
  "orders": [{ "total": 9.5, "qty": 2 }, { "total": 3.0 }]
}`;

const TARGETS: Array<{ value: CodeTarget; label: string }> = [
  { value: "typescript", label: "TypeScript" },
  { value: "java", label: "Java" },
  { value: "go", label: "Go" },
  { value: "python", label: "Python" },
];

export function CodeConverter() {
  const toast = useToast();
  const [input, setInput] = useState(SAMPLE);
  const [rootName, setRootName] = useState("User");
  const [target, setTarget] = useState<CodeTarget>("typescript");
  const [indent, setIndent] = useState<"2" | "4">("2");

  const { output, error } = useMemo(() => {
    try {
      const value = JSON.parse(input) as unknown;
      return {
        output: generateCode(target, rootName, value, indent === "4" ? "    " : "  "),
        error: "",
      };
    } catch (e) {
      return { output: "", error: e instanceof Error ? e.message : "Invalid JSON." };
    }
  }, [input, rootName, target, indent]);

  const fileName = `${toPascal(rootName)}.${CODE_EXT[target]}`;

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-start gap-2">
        <span className="mt-5">
          <Segmented
            label="Target language"
            options={TARGETS}
            value={target}
            onChange={setTarget}
          />
        </span>
        <Field label="Root type name">
          <Input
            aria-label="Root type name"
            className="w-44 font-mono"
            value={rootName}
            onChange={(e) => setRootName(e.target.value)}
          />
        </Field>
        <Field label="Indentation">
          <Select
            aria-label="Indentation"
            className="w-32"
            value={indent}
            onChange={(e) => setIndent(e.target.value as "2" | "4")}
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
          </Select>
        </Field>
        <span className="ml-auto mt-5 flex gap-1.5">
          <Button
            variant="ghost"
            disabled={!output}
            onClick={() => {
              downloadText(fileName, output);
              toast(`Downloaded ${fileName}`);
            }}
          >
            Download
          </Button>
          <CopyButton text={output} label="Copy code" />
        </span>
      </div>

      {error && (
        <ErrorNotice
          message={`Invalid JSON: ${error} Fix the input and generation resumes live.`}
        />
      )}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Panel
          title="JSON input"
          actions={
            <Button variant="ghost" className="h-7 text-xs" onClick={() => setInput(SAMPLE)}>
              Sample
            </Button>
          }
        >
          <TextArea
            monospace
            aria-label="JSON input"
            className="h-full min-h-56 resize-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder="Paste JSON…"
          />
        </Panel>
        <Panel
          title={`${TARGETS.find((t) => t.value === target)?.label} output`}
          actions={output ? <CopyButton text={output} label="Copy" /> : undefined}
        >
          <TextArea
            monospace
            readOnly
            aria-label="Generated code"
            className="h-full min-h-56 resize-none bg-zinc-50 dark:bg-zinc-950/40"
            value={output}
            spellCheck={false}
            placeholder="Generated code appears here…"
          />
        </Panel>
      </div>

      <p className="text-xs leading-relaxed text-zinc-500">
        Inference merges array element shapes: fields missing in some elements become optional,
        mixed primitive kinds become a union (<code className="font-mono">unknown</code> /{" "}
        <code className="font-mono">Object</code> /{" "}
        <code className="font-mono">interface{"{}"}</code> / <code className="font-mono">Any</code>
        ). ISO date-time strings become <code className="font-mono">time.Time</code>/
        <code className="font-mono">OffsetDateTime</code> in Go/Java, plain strings elsewhere.
        Generation is a starting point — review names and nullability before production use.
      </p>
    </div>
  );
}
