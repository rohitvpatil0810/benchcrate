import { useMemo, useState } from "react";
import { Plus, TriangleAlert, X } from "lucide-react";
import {
  Button,
  CopyButton,
  Field,
  IconButton,
  Input,
  Panel,
  Segmented,
  Select,
  TextArea,
} from "@/components/common/ui";
import { downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import { KeyValueEditor } from "@/components/editor/KeyValueEditor";
import {
  CURL_EXT,
  SAMPLE_CURL,
  generateCurlCode,
  parseCurl,
  type CurlTarget,
  type ParsedCurl,
} from "../utils/curl";

const TARGETS: Array<{ value: CurlTarget; label: string }> = [
  { value: "fetch", label: "Fetch" },
  { value: "axios", label: "Axios" },
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
];

export function CurlConverter() {
  const toast = useToast();
  const [curlText, setCurlText] = useState(SAMPLE_CURL);
  const [parsed, setParsed] = useState<ParsedCurl>(() => parseCurl(SAMPLE_CURL));
  const [target, setTarget] = useState<CurlTarget>("fetch");

  const output = useMemo(() => generateCurlCode(target, parsed), [target, parsed]);
  const set = (patch: Partial<ParsedCurl>) => setParsed((p) => ({ ...p, ...patch }));

  return (
    <div className="flex h-full flex-col gap-3 p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Output language" options={TARGETS} value={target} onChange={setTarget} />
        <Segmented
          label="Body kind"
          options={[
            { value: "raw", label: "Raw body" },
            { value: "form", label: "Form-data" },
          ]}
          value={parsed.bodyKind === "form" ? "form" : "raw"}
          onChange={(v) =>
            set({ bodyKind: v === "form" ? "form" : parsed.body.trim() ? "raw" : "none" })
          }
        />
        <span className="ml-auto flex gap-1.5">
          <Button
            variant="ghost"
            disabled={!output}
            onClick={() => {
              downloadText(`converted.${CURL_EXT[target]}`, output);
              toast("Downloaded generated code.");
            }}
          >
            Download
          </Button>
          <CopyButton text={output} label="Copy code" />
        </span>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel
            title="cURL command (parsed locally, never executed)"
            actions={
              <Button
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => {
                  setCurlText(SAMPLE_CURL);
                  setParsed(parseCurl(SAMPLE_CURL));
                }}
              >
                Sample
              </Button>
            }
          >
            <TextArea
              monospace
              rows={6}
              aria-label="cURL command"
              value={curlText}
              onChange={(e) => {
                setCurlText(e.target.value);
                setParsed(parseCurl(e.target.value));
              }}
              spellCheck={false}
              placeholder="curl -X POST https://… -H '…' -d '…'"
              className="resize-y"
            />
            {parsed.warnings.length > 0 && (
              <ul className="mt-2 space-y-1" aria-label="Parsing warnings">
                {parsed.warnings.map((w, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
                  >
                    <TriangleAlert size={13} className="mt-0.5 shrink-0" aria-hidden /> {w}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Parsed request (editable)">
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Field label="Method">
                  <Select
                    aria-label="HTTP method"
                    className="w-32 font-mono"
                    value={parsed.method}
                    onChange={(e) => set({ method: e.target.value })}
                  >
                    {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </Select>
                </Field>
                <div className="min-w-56 flex-1">
                  <Field label="URL (without query)">
                    <Input
                      aria-label="Request URL"
                      className="font-mono"
                      value={parsed.url}
                      onChange={(e) => set({ url: e.target.value })}
                      placeholder="https://…"
                    />
                  </Field>
                </div>
              </div>
              <Field label="Query parameters">
                <KeyValueEditor
                  label="Query parameter"
                  rows={parsed.query.map((q, i) => ({
                    id: `${i}-${q.key}`,
                    key: q.key,
                    value: q.value,
                    enabled: true,
                  }))}
                  onChange={(rows) =>
                    set({ query: rows.map((r) => ({ key: r.key, value: r.value })) })
                  }
                />
              </Field>
              <Field label="Headers">
                <KeyValueEditor
                  label="Header"
                  rows={parsed.headers.map((h, i) => ({
                    id: `${i}-${h.key}`,
                    key: h.key,
                    value: h.value,
                    enabled: true,
                  }))}
                  onChange={(rows) =>
                    set({ headers: rows.map((r) => ({ key: r.key, value: r.value })) })
                  }
                />
              </Field>
              {parsed.bodyKind === "form" ? (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
                    Form fields
                  </span>
                  {parsed.formFields.map((f, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-[1fr_6.5rem_1.4fr_2rem] items-center gap-1.5"
                    >
                      <Input
                        aria-label="Form field key"
                        className="font-mono"
                        value={f.key}
                        onChange={(e) =>
                          set({
                            formFields: parsed.formFields.map((x, j) =>
                              j === i ? { ...x, key: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <Select
                        aria-label="Form field type"
                        className="w-full"
                        value={f.isFile ? "file" : "text"}
                        onChange={(e) =>
                          set({
                            formFields: parsed.formFields.map((x, j) =>
                              j === i ? { ...x, isFile: e.target.value === "file" } : x,
                            ),
                          })
                        }
                      >
                        <option value="text">Text</option>
                        <option value="file">File</option>
                      </Select>
                      <Input
                        aria-label={f.isFile ? "File name" : "Form field value"}
                        className="font-mono"
                        placeholder={f.isFile ? "filename" : "Value"}
                        value={f.value}
                        onChange={(e) =>
                          set({
                            formFields: parsed.formFields.map((x, j) =>
                              j === i ? { ...x, value: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <IconButton
                        label="Remove form field"
                        onClick={() =>
                          set({ formFields: parsed.formFields.filter((_, j) => j !== i) })
                        }
                      >
                        <X size={14} />
                      </IconButton>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() =>
                      set({
                        formFields: [...parsed.formFields, { key: "", value: "", isFile: false }],
                      })
                    }
                  >
                    <Plus size={13} aria-hidden /> Add field
                  </Button>
                </div>
              ) : (
                <Field label="Raw body">
                  <TextArea
                    monospace
                    rows={4}
                    aria-label="Request body"
                    className="resize-y"
                    value={parsed.body}
                    onChange={(e) =>
                      set({ body: e.target.value, bodyKind: e.target.value ? "raw" : "none" })
                    }
                    placeholder="Request body…"
                  />
                </Field>
              )}
            </div>
          </Panel>
        </div>

        <Panel
          title={`${TARGETS.find((t) => t.value === target)?.label} code`}
          actions={<CopyButton text={output} label="Copy" />}
        >
          <TextArea
            monospace
            readOnly
            aria-label="Generated code"
            className="h-full min-h-64 resize-none bg-zinc-50 dark:bg-zinc-950/40"
            value={output}
            spellCheck={false}
            placeholder="Generated code appears here…"
          />
        </Panel>
      </div>
    </div>
  );
}
