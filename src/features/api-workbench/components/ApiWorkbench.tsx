import { useEffect, useMemo, useRef, useState } from "react";
import { Info, Send, X } from "lucide-react";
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
import { cx, downloadText } from "@/lib/browser";
import { useToast } from "@/app/toast";
import {
  allRecords,
  deleteRecord,
  kvGet,
  kvSetSafe,
  putRecord,
  uid,
  type StoredRecord,
} from "@/storage/db";
import type { ApiRequestDraft, ApiResponseData, HttpMethod } from "../types/types";
import {
  emptyFormField,
  emptyRow,
  isMultipart,
  isUrlEncoded,
  methodCanHaveBody,
  prettyBody,
  statusClass,
} from "../utils/request";
import { sendRequest } from "../services/request";
import { KeyValueEditor } from "@/components/editor/KeyValueEditor";
import { FormDataEditor } from "./FormDataEditor";

const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
type Tab = "params" | "headers" | "body" | "env";

const defaultDraft = (): ApiRequestDraft => ({
  method: "GET",
  url: "{{base}}/todos/1",
  params: [emptyRow()],
  headers: [{ ...emptyRow(), key: "Accept", value: "application/json" }],
  body: '{\n  "title": "Write Benchcrate docs"\n}',
  contentType: "application/json",
  formFields: [emptyFormField()],
});

/** Fill defaults for drafts saved before form fields existed. */
const normalizeDraft = (d: ApiRequestDraft): ApiRequestDraft => ({
  ...defaultDraft(),
  ...d,
  params: d.params?.length ? d.params : [emptyRow()],
  headers: d.headers?.length ? d.headers : [],
  formFields: d.formFields?.length ? d.formFields : [emptyFormField()],
});

interface HistoryEntry extends StoredRecord {
  method?: string;
  url?: string;
  status?: number;
  durationMs?: number;
  draft?: ApiRequestDraft;
}
interface CollectionEntry extends StoredRecord {
  name?: string;
  draft?: ApiRequestDraft;
}

export function ApiWorkbench() {
  const toast = useToast();
  const [draft, setDraft] = useState<ApiRequestDraft>(defaultDraft);
  const [env, setEnv] = useState<Record<string, string>>({
    base: "https://jsonplaceholder.typicode.com",
  });
  const [tab, setTab] = useState<Tab>("params");
  const [response, setResponse] = useState<ApiResponseData | undefined>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [rawBody, setRawBody] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [collections, setCollections] = useState<CollectionEntry[]>([]);
  const [collectionName, setCollectionName] = useState("My request");
  const [showCorsNote, setShowCorsNote] = useState(true);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    kvGet<Record<string, string>>("api-env")
      .then((v) => {
        if (v) setEnv(v);
      })
      .catch(() => undefined);
    allRecords<HistoryEntry>("api-history")
      .then(setHistory)
      .catch(() => setHistory([]));
    allRecords<CollectionEntry>("api-collection")
      .then(setCollections)
      .catch(() => setCollections([]));
  }, []);
  useEffect(() => kvSetSafe("api-env", env), [env]);

  const envRows = useMemo(
    () => Object.entries(env).map(([k, v]) => ({ id: k, key: k, value: v, enabled: true })),
    [env],
  );
  const setEnvRows = (rows: typeof envRows) =>
    setEnv(
      Object.fromEntries(rows.filter((r) => r.key.trim()).map((r) => [r.key.trim(), r.value])),
    );

  const set = (patch: Partial<ApiRequestDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const send = async () => {
    setSending(true);
    setError("");
    const outcome = await sendRequest(draft, env);
    setSending(false);
    if (outcome.error) {
      setError(outcome.error);
      setResponse(undefined);
      return;
    }
    setResponse(outcome.response);
    try {
      await putRecord({
        id: uid(),
        kind: "api-history",
        createdAt: Date.now(),
        method: draft.method,
        url: outcome.requestUrl,
        status: outcome.response!.status,
        durationMs: outcome.response!.durationMs,
        draft,
      });
      setHistory(await allRecords<HistoryEntry>("api-history"));
    } catch {
      /* history is best-effort */
    }
  };

  const saveCollection = async () => {
    try {
      await putRecord({
        id: uid(),
        kind: "api-collection",
        createdAt: Date.now(),
        name: collectionName || "Untitled",
        draft,
      });
      setCollections(await allRecords<CollectionEntry>("api-collection"));
      toast("Request saved to collection (local).");
    } catch {
      toast("Could not save collection entry.", "err");
    }
  };

  const exportWorkspace = () => {
    downloadText(
      "benchcrate-api-workspace.json",
      JSON.stringify(
        {
          env,
          collections: collections.map((c) => ({ name: c.name, draft: c.draft })),
          exportedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
      "application/json",
    );
    toast("Exported environment + collections.");
  };

  const importWorkspace = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as {
        env?: Record<string, string>;
        collections?: Array<{ name?: string; draft?: ApiRequestDraft }>;
      };
      if (data.env && typeof data.env === "object") setEnv(data.env);
      for (const c of data.collections ?? []) {
        if (c.draft?.url)
          await putRecord({
            id: uid(),
            kind: "api-collection",
            createdAt: Date.now(),
            name: c.name ?? "Imported",
            draft: c.draft,
          });
      }
      setCollections(await allRecords<CollectionEntry>("api-collection"));
      toast("Workspace imported.");
    } catch {
      toast("Import failed — file is not a valid Benchcrate API workspace export.", "err");
    }
  };

  const sc = response ? statusClass(response.status) : "info";
  const scCls =
    sc === "ok"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
      : sc === "server" || sc === "client"
        ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
        : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200";

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto grid max-w-6xl gap-3">
        <Panel title="Request">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="HTTP method"
                className="w-32 font-mono"
                value={draft.method}
                onChange={(e) => set({ method: e.target.value as HttpMethod })}
              >
                {METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
              <Input
                aria-label="Request URL"
                className="min-w-48 flex-1 font-mono"
                placeholder="{{base}}/todos/1"
                value={draft.url}
                onChange={(e) => set({ url: e.target.value })}
              />
              <Button variant="primary" disabled={sending} onClick={send}>
                <Send size={14} aria-hidden /> {sending ? "Sending…" : "Send"}
              </Button>
              <CopyButton text={() => `${draft.method} ${draft.url}`} label="Copy request line" />
            </div>

            <Segmented
              label="Request sections"
              options={[
                { value: "params", label: "Query params" },
                { value: "headers", label: "Headers" },
                { value: "body", label: "Body" },
                { value: "env", label: "Environment" },
              ]}
              value={tab}
              onChange={setTab}
            />

            {/* Reserved height (tallest tab = compact Body) so switching tabs
                never shifts the Response panel below. */}
            <div className="min-h-33">
              {tab === "params" && (
                <KeyValueEditor
                  label="Query parameter"
                  rows={draft.params}
                  onChange={(params) => set({ params })}
                />
              )}
              {tab === "headers" && (
                <KeyValueEditor
                  label="Header"
                  rows={draft.headers}
                  onChange={(headers) => set({ headers })}
                />
              )}
              {tab === "body" && (
                <div className="space-y-2">
                  {!methodCanHaveBody(draft.method) && (
                    <p
                      role="note"
                      className="flex items-center gap-2 rounded-md border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-900 dark:border-l-amber-500 dark:bg-amber-950/30 dark:text-amber-100"
                    >
                      <Info size={14} className="shrink-0" aria-hidden />
                      {draft.method} requests can't carry a body in browsers — fetch rejects it.
                      Your draft is kept but not sent; switch to POST, PUT or PATCH to send it.
                    </p>
                  )}
                  <fieldset
                    disabled={!methodCanHaveBody(draft.method)}
                    className="space-y-2 disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
                        Content-Type
                      </span>
                      <Select
                        aria-label="Content type"
                        className="w-56 font-mono"
                        value={draft.contentType}
                        onChange={(e) => set({ contentType: e.target.value })}
                      >
                        <option>application/json</option>
                        <option>multipart/form-data</option>
                        <option>application/x-www-form-urlencoded</option>
                        <option>text/plain</option>
                      </Select>
                    </div>
                    {isMultipart(draft) ? (
                      <FormDataEditor
                        fields={draft.formFields}
                        onChange={(formFields) => set({ formFields })}
                      />
                    ) : isUrlEncoded(draft) ? (
                      <KeyValueEditor
                        label="Form field"
                        rows={draft.formFields.map((f) => ({
                          id: f.id,
                          key: f.key,
                          value: f.value,
                          enabled: true,
                        }))}
                        onChange={(rows) =>
                          set({
                            formFields: rows.map((r) => ({
                              ...(draft.formFields.find((f) => f.id === r.id) ?? emptyFormField()),
                              id: r.id,
                              key: r.key,
                              value: r.value,
                              kind: "text" as const,
                            })),
                          })
                        }
                      />
                    ) : (
                      <TextArea
                        monospace
                        rows={3}
                        className="resize-y"
                        aria-label="Request body"
                        value={draft.body}
                        onChange={(e) => set({ body: e.target.value })}
                        placeholder="Request body"
                      />
                    )}
                  </fieldset>
                </div>
              )}
              {tab === "env" && (
                <div className="space-y-2">
                  <p className="truncate text-[13px] text-zinc-500">
                    Replaces <code className="font-mono text-xs">{"{{name}}"}</code> in URL, params,
                    headers &amp; body.
                  </p>
                  <KeyValueEditor
                    label="Environment variable"
                    rows={envRows.length ? envRows : [emptyRow()]}
                    onChange={setEnvRows}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <Input
                aria-label="Collection entry name"
                className="w-44"
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
              />
              <Button onClick={saveCollection}>Save to collection</Button>
              <Button variant="ghost" onClick={exportWorkspace}>
                Export workspace
              </Button>
              <Button variant="ghost" onClick={() => importRef.current?.click()}>
                Import workspace
              </Button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                aria-label="Import API workspace"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importWorkspace(f);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        </Panel>

        {error && <ErrorNotice message={error} />}

        <Panel
          title="Response"
          actions={
            response ? (
              <CopyButton
                text={rawBody ? response.body : prettyBody(response.body)}
                label="Copy body"
              />
            ) : undefined
          }
        >
          {!response ? (
            <EmptyState
              title={sending ? "Sending request…" : "No response yet"}
              hint="Press Send. Try the default jsonplaceholder URL (it sends permissive CORS headers)."
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className={cx("rounded px-2 py-0.5 font-mono text-xs font-semibold", scCls)}>
                  {response.status} {response.statusText}
                </span>
                <span className="text-zinc-500">{response.durationMs} ms</span>
                <span className="text-zinc-500">{response.sizeBytes.toLocaleString()} bytes</span>
                <Segmented
                  label="Body view"
                  options={[
                    { value: "pretty", label: "Pretty" },
                    { value: "raw", label: "Raw" },
                  ]}
                  value={rawBody ? "raw" : "pretty"}
                  onChange={(v) => setRawBody(v === "raw")}
                />
              </div>
              <TextArea
                monospace
                readOnly
                rows={10}
                aria-label="Response body"
                value={rawBody ? response.body : prettyBody(response.body)}
              />
              <details>
                <summary className="cursor-pointer text-[13px] font-medium">
                  Response headers ({response.headers.length})
                </summary>
                <dl className="mt-2 font-mono text-xs">
                  {response.headers.map(([k, v], i) => (
                    <div
                      key={i}
                      className="flex gap-2 border-b border-zinc-100 py-1 dark:border-zinc-800"
                    >
                      <dt className="w-48 shrink-0 text-zinc-500">{k}</dt>
                      <dd className="min-w-0 break-all">{v}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </div>
          )}
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title={`History (${history.length})`}
            actions={
              history.length > 0 ? (
                <Button
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={async () => {
                    for (const h of history) await deleteRecord(h.id).catch(() => undefined);
                    setHistory([]);
                  }}
                >
                  Clear all
                </Button>
              ) : undefined
            }
          >
            {history.length === 0 ? (
              <EmptyState
                title="No requests yet"
                hint="Sent requests appear here with status and timing."
              />
            ) : (
              <ul className="space-y-1">
                {history.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left font-mono text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      onClick={() => {
                        if (h.draft) setDraft(normalizeDraft(h.draft));
                        toast("Loaded request from history.");
                      }}
                    >
                      <span className="w-14 shrink-0 font-semibold">{h.method}</span>
                      <span className="min-w-0 flex-1 truncate">{h.url}</span>
                      <span className="shrink-0 text-zinc-400">
                        {h.status} · {h.durationMs}ms
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title={`Collection (${collections.length})`}
            actions={
              collections.length > 0 ? (
                <Button variant="ghost" className="h-7 text-xs" onClick={exportWorkspace}>
                  Export
                </Button>
              ) : undefined
            }
          >
            {collections.length === 0 ? (
              <EmptyState
                title="Nothing saved yet"
                hint="Name the current request above and choose “Save to collection”."
              />
            ) : (
              <ul className="space-y-1">
                {collections.map((c) => (
                  <li key={c.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      className="min-w-0 flex-1 rounded px-2 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      onClick={() => {
                        if (c.draft) setDraft(normalizeDraft(c.draft));
                      }}
                    >
                      <span className="block truncate text-[13px] font-medium">
                        {c.name ?? "Untitled"}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-zinc-400">
                        {c.draft?.method} {c.draft?.url}
                      </span>
                    </button>
                    <Button
                      variant="danger"
                      className="h-7 shrink-0 px-2 text-xs"
                      onClick={async () => {
                        await deleteRecord(c.id).catch(() => undefined);
                        setCollections(
                          await allRecords<CollectionEntry>("api-collection").catch(() => []),
                        );
                      }}
                    >
                      Delete
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        {showCorsNote && (
          <p
            role="note"
            className="flex items-center gap-2 rounded-md border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-900 dark:border-l-amber-500 dark:bg-amber-950/30 dark:text-amber-100"
          >
            <Info size={14} className="shrink-0" aria-hidden />
            <span className="flex-1">
              Browser <code className="font-mono">fetch</code> respects CORS — servers without CORS
              headers will fail here. Nothing is proxied.
            </span>
            <button
              type="button"
              aria-label="Dismiss CORS note"
              onClick={() => setShowCorsNote(false)}
              className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X size={13} aria-hidden />
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
