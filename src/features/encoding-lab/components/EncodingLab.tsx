import { useMemo, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  Field,
  Panel,
  Select,
  TextArea,
} from "@/components/common/ui";
import { cx } from "@/lib/browser";
import {
  base64ToText,
  binaryToText,
  bytesToBase64,
  hexToText,
  htmlDecode,
  htmlEncode,
  inspectUnicode,
  slugify,
  textToBinary,
  textToHex,
  transforms,
  urlDecode,
  urlEncode,
} from "../utils/encoding";

type ToolId = "base64" | "url" | "html" | "hex" | "binary" | "unicode" | "transform";

const TOOLS: Array<{ id: ToolId; label: string; hint: string }> = [
  { id: "base64", label: "Base64", hint: "UTF-8 safe encode / decode" },
  { id: "url", label: "URL", hint: "encodeURIComponent / decode" },
  { id: "html", label: "HTML entities", hint: "& < > \" ' and numeric entities" },
  { id: "hex", label: "Hexadecimal", hint: "Bytes as hex pairs" },
  { id: "binary", label: "Binary", hint: "Bytes as 8-bit groups" },
  { id: "unicode", label: "Unicode inspector", hint: "Code points, UTF-8 bytes, \\u escapes" },
  { id: "transform", label: "Text transforms", hint: "Case, slug, reverse, ROT13…" },
];

const PAIRS: Partial<
  Record<ToolId, [string, string, (s: string) => string, (s: string) => string]>
> = {
  base64: ["Encode", "Decode", bytesToBase64, base64ToText],
  url: ["Encode", "Decode", urlEncode, urlDecode],
  html: ["Encode", "Decode", htmlEncode, htmlDecode],
  hex: ["Text → Hex", "Hex → Text", textToHex, hexToText],
  binary: ["Text → Binary", "Binary → Text", textToBinary, binaryToText],
};

export function EncodingLab() {
  const [tool, setTool] = useState<ToolId>("base64");
  const [direction, setDirection] = useState<0 | 1>(0);
  const [input, setInput] = useState("Hello, Benchcrate ✓");
  const [transformName, setTransformName] = useState("Title Case");

  const pair = PAIRS[tool];
  const { output, error } = useMemo(() => {
    try {
      if (tool === "unicode") return { output: "", error: "" };
      if (tool === "transform")
        return { output: (transforms[transformName] ?? slugify)(input), error: "" };
      if (!pair) return { output: "", error: "" };
      return { output: (direction === 0 ? pair[2] : pair[3])(input), error: "" };
    } catch (e) {
      return {
        output: "",
        error: e instanceof Error ? e.message : "Conversion failed. Check the input format.",
      };
    }
  }, [tool, direction, input, transformName, pair]);

  const rows = useMemo(() => (tool === "unicode" ? inspectUnicode(input) : []), [tool, input]);

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:flex-row md:p-4">
      <nav
        aria-label="Encoding tools"
        className="flex shrink-0 gap-1 overflow-x-auto md:w-56 md:flex-col md:overflow-visible"
      >
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tool === t.id ? "true" : undefined}
            onClick={() => setTool(t.id)}
            className={cx(
              "shrink-0 rounded-md px-3 py-2 text-left",
              tool === t.id
                ? "bg-zinc-200/70 dark:bg-zinc-800"
                : "hover:bg-zinc-100 dark:hover:bg-zinc-800/60",
            )}
          >
            <span className="block text-[13px] font-medium whitespace-nowrap">{t.label}</span>
            <span className="hidden truncate text-xs text-zinc-500 md:block">{t.hint}</span>
          </button>
        ))}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {pair && (
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700"
              role="tablist"
              aria-label="Direction"
            >
              {[pair[0], pair[1]].map((label, i) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={direction === i}
                  onClick={() => setDirection(i as 0 | 1)}
                  className={cx(
                    "h-7 rounded px-2.5 text-xs font-medium",
                    direction === i
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "text-zinc-600 dark:text-zinc-400",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button
              variant="ghost"
              onClick={() => {
                if (!error) setInput(output);
              }}
              disabled={!!error || !input}
              aria-label="Use output as input"
            >
              <ArrowRightLeft size={14} aria-hidden /> Use output as input
            </Button>
            <CopyButton text={output} label="Copy output" />
          </div>
        )}
        {tool === "transform" && (
          <div className="flex items-start gap-2">
            <Field label="Transform">
              <Select
                aria-label="Transform"
                value={transformName}
                onChange={(e) => setTransformName(e.target.value)}
                className="w-48"
              >
                {Object.keys(transforms).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </Select>
            </Field>
            <span className="mt-5">
              <CopyButton text={output} label="Copy output" />
            </span>
          </div>
        )}

        {error && <ErrorNotice message={error} />}

        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
          <Panel
            title="Input"
            actions={<span className="text-xs text-zinc-400">{input.length} chars</span>}
          >
            <TextArea
              monospace
              aria-label="Input"
              className="h-full min-h-48 resize-none"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              spellCheck={false}
            />
          </Panel>
          <Panel title={tool === "unicode" ? "Code points" : "Output"}>
            {tool === "unicode" ? (
              rows.length === 0 ? (
                <EmptyState title="Nothing to inspect" hint="Type text on the left." />
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="text-zinc-400">
                        <th className="py-1 pr-2 font-medium">Char</th>
                        <th className="py-1 pr-2 font-medium">Code point</th>
                        <th className="py-1 pr-2 font-medium">Decimal</th>
                        <th className="py-1 pr-2 font-medium">UTF-8</th>
                        <th className="py-1 font-medium">Escape</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 500).map((r, i) => (
                        <tr key={i} className="border-t border-zinc-100 dark:border-zinc-800">
                          <td className="py-1 pr-2">{r.char}</td>
                          <td className="py-1 pr-2">{r.codePoint}</td>
                          <td className="py-1 pr-2">{r.decimal}</td>
                          <td className="py-1 pr-2">{r.utf8Hex}</td>
                          <td className="py-1">{r.escaped}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rows.length > 500 && (
                    <p className="pt-2 text-xs text-zinc-400">Showing first 500 characters.</p>
                  )}
                </div>
              )
            ) : (
              <TextArea
                monospace
                aria-label="Output"
                readOnly
                className="h-full min-h-48 resize-none bg-zinc-50 dark:bg-zinc-950/40"
                value={output}
                spellCheck={false}
                placeholder="Output appears here…"
              />
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
