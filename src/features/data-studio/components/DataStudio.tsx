import { useMemo, useState } from "react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  Input,
  Panel,
  Segmented,
  Select,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import { JsonTree, type JsonTreeValue } from "@/components/editor/JsonTree";
import {
  SAMPLES,
  formatData,
  minifyData,
  parseData,
  stringifyData,
  type DataFormat,
} from "../utils/data";

const FORMATS: Array<{ value: DataFormat; label: string }> = [
  { value: "yaml", label: "YAML" },
  { value: "toml", label: "TOML" },
  { value: "xml", label: "XML" },
  { value: "json", label: "JSON" },
];
const EXT: Record<DataFormat, string> = { yaml: "yaml", toml: "toml", xml: "xml", json: "json" };

export function DataStudio() {
  const toast = useToast();
  const [source, setSource] = useState<DataFormat>("yaml");
  const [target, setTarget] = useState<DataFormat>("json");
  const [input, setInput] = useState(SAMPLES.yaml);
  const [xmlRoot, setXmlRoot] = useState("root");
  const [view, setView] = useState<"text" | "tree">("text");

  const parsed = useMemo(() => parseData(source, input), [source, input]);

  const { output, convError } = useMemo(() => {
    if (parsed.error || parsed.value === undefined) return { output: "", convError: "" };
    try {
      return { output: stringifyData(target, parsed.value, xmlRoot), convError: "" };
    } catch (e) {
      return { output: "", convError: e instanceof Error ? e.message : "Conversion failed." };
    }
  }, [parsed, target, xmlRoot]);

  const treeValue = useMemo<JsonTreeValue | undefined>(() => {
    if (parsed.value === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(parsed.value)) as JsonTreeValue;
    } catch {
      return undefined;
    }
  }, [parsed.value]);

  const act = (fn: () => string, okMsg: string) => {
    try {
      setInput(fn());
      toast(okMsg);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Operation failed.", "err");
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Source format"
          options={FORMATS}
          value={source}
          onChange={(v) => {
            setSource(v);
            setInput(SAMPLES[v]);
          }}
        />
        <span aria-hidden className="text-zinc-400">
          →
        </span>
        <Select
          aria-label="Target format"
          className="w-36"
          value={target}
          onChange={(e) => setTarget(e.target.value as DataFormat)}
        >
          {FORMATS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
        {target === "xml" && (
          <Input
            aria-label="XML root element name"
            className="w-36 font-mono"
            value={xmlRoot}
            onChange={(e) => setXmlRoot(e.target.value)}
            placeholder="root element"
          />
        )}
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Button onClick={() => setInput(SAMPLES[source])}>
            Load {source.toUpperCase()} sample
          </Button>
          <Button
            onClick={() =>
              act(() => formatData(source, input), `Formatted as ${source.toUpperCase()}.`)
            }
          >
            Format
          </Button>
          <Button
            variant="ghost"
            disabled={source === "yaml" || source === "toml"}
            title="Minify is available for JSON and XML"
            onClick={() => act(() => minifyData(source, input), "Minified.")}
          >
            Minify
          </Button>
          <Button
            variant="ghost"
            disabled={!output}
            onClick={() => downloadText(`benchcrate-converted.${EXT[target]}`, output)}
          >
            Download
          </Button>
          <CopyButton text={output} label="Copy output" />
        </span>
      </div>

      {parsed.error && (
        <ErrorNotice
          message={`Could not parse ${source.toUpperCase()}: ${parsed.error.message}${parsed.error.line ? ` (line ${parsed.error.line}${parsed.error.column ? `, column ${parsed.error.column}` : ""})` : ""} Fix the input — conversion updates live.`}
        />
      )}
      {convError && <ErrorNotice message={convError} />}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Panel title={`${source.toUpperCase()} input`}>
          <TextArea
            monospace
            aria-label={`${source} input`}
            className="h-full min-h-56 resize-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder={`Paste ${source.toUpperCase()}…`}
          />
        </Panel>
        <Panel
          title={`${target.toUpperCase()} output`}
          actions={
            treeValue !== undefined && target !== "xml" ? (
              <Segmented
                label="Output view"
                options={[
                  { value: "text", label: "Text" },
                  { value: "tree", label: "Tree" },
                ]}
                value={view}
                onChange={setView}
              />
            ) : undefined
          }
        >
          {parsed.error ? (
            <EmptyState
              title="Nothing to convert yet"
              hint="Fix the parse error above and the converted output appears here."
            />
          ) : view === "tree" && treeValue !== undefined ? (
            <JsonTree value={treeValue} />
          ) : (
            <TextArea
              monospace
              readOnly
              aria-label="Converted output"
              className="h-full min-h-56 resize-none bg-zinc-50 dark:bg-zinc-950/40"
              value={output}
              spellCheck={false}
              placeholder="Converted output appears here…"
            />
          )}
        </Panel>
      </div>

      <p className="text-xs leading-relaxed text-zinc-500">
        <strong className="font-medium text-zinc-600 dark:text-zinc-300">Conversion limits:</strong>{" "}
        XML attributes map to <code className="font-mono">@name</code> and mixed text to{" "}
        <code className="font-mono">#text</code>; namespace prefixes are kept verbatim and
        XML→JSON→XML is not guaranteed to round-trip comments, processing instructions, or
        mixed-content order. TOML output needs a top-level table. YAML anchors/aliases are resolved
        into plain copies. Dates become ISO strings in JSON.
      </p>
    </div>
  );
}
