import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorNotice,
  KeyValue,
  Panel,
  TextArea,
} from "@/components/common/ui";
import {
  CLAIM_DESCRIPTIONS,
  DATE_CLAIMS,
  SAMPLE_JWT,
  claimStatus,
  decodeJwt,
  formatNumericDate,
  relativeFromNow,
} from "../utils/jwt";

export function JwtInspector() {
  const [token, setToken] = useState(SAMPLE_JWT);
  const result = useMemo(() => {
    if (!token.trim()) return { decoded: undefined, error: "" };
    try {
      return { decoded: decodeJwt(token), error: "" };
    } catch (e) {
      return {
        decoded: undefined,
        error: e instanceof Error ? e.message : "Could not decode token.",
      };
    }
  }, [token]);
  const d = result.decoded;
  const status = d ? claimStatus(d.payload) : undefined;

  return (
    <div className="flex h-full flex-col gap-3 overflow-auto p-3 md:p-4">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-sm text-zinc-500">
            Paste a JWT to decode its header and claims. Decoding is not verification.
          </p>
          <Button onClick={() => setToken(SAMPLE_JWT)}>Load sample (expired)</Button>
          <CopyButton text={token.trim()} label="Copy token" />
        </div>

        <TextArea
          monospace
          rows={4}
          aria-label="JWT token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="eyJhbGciOi…"
          spellCheck={false}
        />
        {result.error && (
          <ErrorNotice message={`${result.error} Check for missing segments or truncation.`} />
        )}

        {d && status && (
          <>
            <div
              role="status"
              className={`flex items-start gap-2 rounded-md border px-3 py-2 text-[13px] ${status.expired ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"}`}
            >
              {status.expired ? (
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
              ) : (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />
              )}
              <span>
                {status.expired ? (
                  <>
                    This token is <strong>expired</strong>
                    {typeof d.payload.exp === "number" ? (
                      <>
                        {" "}
                        (exp {formatNumericDate(d.payload.exp)}, {relativeFromNow(d.payload.exp)}).
                      </>
                    ) : (
                      "."
                    )}
                  </>
                ) : (
                  <>
                    Not expired
                    {typeof d.payload.exp === "number" ? (
                      <>
                        {" "}
                        — expires {formatNumericDate(d.payload.exp)} (
                        {relativeFromNow(d.payload.exp)}).
                      </>
                    ) : (
                      " (no exp claim)."
                    )}
                  </>
                )}
                {status.notYetValid && " It is also not yet valid (nbf is in the future)."}
              </span>
            </div>

            <p
              className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
              role="note"
            >
              <strong>Decoded ≠ authentic.</strong> Anyone can decode a JWT — the signature segment
              ({d.signatureBytes} bytes) is shown but <em>not verified</em> here. Authenticity
              requires verifying the signature with the issuer&apos;s key/algorithm (e.g. HS256
              secret or RS256 public key) on a trusted backend.
            </p>

            <div className="grid gap-3 lg:grid-cols-2">
              <Panel
                title="Header"
                actions={<CopyButton text={JSON.stringify(d.header, null, 2)} />}
              >
                <pre className="overflow-auto font-mono text-xs leading-relaxed">
                  {JSON.stringify(d.header, null, 2)}
                </pre>
              </Panel>
              <Panel
                title="Payload / claims"
                actions={<CopyButton text={JSON.stringify(d.payload, null, 2)} />}
              >
                <pre className="overflow-auto font-mono text-xs leading-relaxed">
                  {JSON.stringify(d.payload, null, 2)}
                </pre>
              </Panel>
            </div>

            <Panel title="Claims">
              <dl>
                {Object.entries(d.payload).map(([k, v]) => {
                  const isDate =
                    (DATE_CLAIMS as readonly string[]).includes(k) && typeof v === "number";
                  return (
                    <div
                      key={k}
                      className="grid gap-0.5 border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800 sm:grid-cols-[10rem_1fr_1fr] sm:gap-3"
                    >
                      <dt className="font-mono text-xs font-medium">
                        {k}
                        {CLAIM_DESCRIPTIONS[k] && (
                          <span className="block font-sans text-[11px] font-normal text-zinc-400">
                            {CLAIM_DESCRIPTIONS[k]}
                          </span>
                        )}
                      </dt>
                      <dd className="min-w-0 break-all font-mono text-xs">
                        {typeof v === "string" ? v : JSON.stringify(v)}
                      </dd>
                      <dd className="text-xs text-zinc-500">
                        {isDate ? `${formatNumericDate(v)} · ${relativeFromNow(v)}` : ""}
                      </dd>
                    </div>
                  );
                })}
                <div className="grid gap-0.5 border-b border-zinc-100 py-2 dark:border-zinc-800 sm:grid-cols-[10rem_1fr_1fr] sm:gap-3">
                  <dt className="font-mono text-xs font-medium">
                    signature
                    <span className="block font-sans text-[11px] font-normal text-zinc-400">
                      Base64url segment — not verified
                    </span>
                  </dt>
                  <dd className="min-w-0 break-all font-mono text-xs">
                    {d.signatureBase64Url || "(empty — alg none?)"}
                  </dd>
                  <dd className="text-xs text-zinc-500">{d.signatureBytes} bytes</dd>
                </div>
              </dl>
            </Panel>

            <Panel title="Structure">
              <ol className="list-decimal space-y-1 pl-5 text-[13px] text-zinc-600 dark:text-zinc-300">
                <li>
                  <strong>Header</strong> — algorithm (
                  <code className="font-mono text-xs">{String(d.header.alg ?? "—")}</code>) and
                  type.
                </li>
                <li>
                  <strong>Payload</strong> — claims about the subject; NumericDates are seconds
                  since epoch.
                </li>
                <li>
                  <strong>Signature</strong> — covers{" "}
                  <code className="font-mono text-xs">header.payload</code>; verify with the
                  issuer&apos;s key before trusting any claim.
                </li>
              </ol>
              <div className="mt-3 grid sm:grid-cols-2">
                <KeyValue label="Parts" value="3 (header.payload.signature)" mono={false} />
                <KeyValue label="Algorithm" value={String(d.header.alg ?? "—")} />
              </div>
            </Panel>
          </>
        )}
        {!d && !result.error && (
          <EmptyState title="No token yet" hint="Paste a JWT above, or load the sample." />
        )}
      </div>
    </div>
  );
}
