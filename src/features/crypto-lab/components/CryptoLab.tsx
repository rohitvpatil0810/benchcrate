import { useRef, useState } from "react";
import {
  Button,
  CopyButton,
  ErrorNotice,
  Field,
  Input,
  Panel,
  Select,
  TextArea,
} from "@/components/common/ui";
import { useToast } from "@/app/toast";
import {
  bytesToBase64,
  bytesToHex,
  hashBuffer,
  hashText,
  hmacHex,
  newUuid,
  secureRandomBytes,
  verifyHmac,
  type HashAlgo,
} from "../utils/crypto";

export function CryptoLab() {
  const toast = useToast();
  const [algo, setAlgo] = useState<HashAlgo>("SHA-256");
  const [text, setText] = useState("Hello, Benchcrate");
  const [hash, setHash] = useState("");
  const [error, setError] = useState("");
  const [hmacKey, setHmacKey] = useState("s3cret");
  const [hmacOut, setHmacOut] = useState("");
  const [verifyTarget, setVerifyTarget] = useState("");
  const [verifyResult, setVerifyResult] = useState("");
  const [uuidCount, setUuidCount] = useState(5);
  const [uuids, setUuids] = useState<string[]>([]);
  const [byteCount, setByteCount] = useState(32);
  const [randomOut, setRandomOut] = useState("");
  const [fileInfo, setFileInfo] = useState<Array<{ algo: string; digest: string }>>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const guard = async (fn: () => Promise<void>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} Note: Web Crypto requires a secure context (https or localhost).`
          : "Operation failed.",
      );
    }
  };

  const onFile = (f: File) =>
    guard(async () => {
      const buf = await f.arrayBuffer();
      setFileInfo([
        { algo: `${f.name} · SHA-256`, digest: await hashBuffer(buf, "SHA-256") },
        { algo: `${f.name} · SHA-512`, digest: await hashBuffer(buf, "SHA-512") },
      ]);
      toast(`Hashed ${f.name} locally.`);
    });

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto grid max-w-5xl gap-3">
        <p className="text-sm text-zinc-500">
          All hashing uses the Web Crypto API in this tab — nothing is uploaded. Requires a secure
          context (https or localhost).
        </p>
        {error && <ErrorNotice message={error} />}

        <Panel title="Hash text">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start gap-2">
              <Field label="Algorithm">
                <Select
                  aria-label="Hash algorithm"
                  className="w-36"
                  value={algo}
                  onChange={(e) => setAlgo(e.target.value as HashAlgo)}
                >
                  <option>SHA-256</option>
                  <option>SHA-512</option>
                </Select>
              </Field>
              <Button
                variant="primary"
                className="mt-5"
                onClick={() => guard(async () => setHash(await hashText(text, algo)))}
              >
                Compute hash
              </Button>
            </div>
            <TextArea
              monospace
              rows={3}
              aria-label="Text to hash"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            {hash && (
              <div className="flex items-start gap-2">
                <code className="min-w-0 flex-1 break-all rounded bg-zinc-50 px-2 py-1.5 font-mono text-xs dark:bg-zinc-950">
                  {hash}
                </code>
                <CopyButton text={hash} className="shrink-0" />
              </div>
            )}
          </div>
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="HMAC">
            <div className="space-y-3">
              <Field label="Secret key">
                <Input
                  type="text"
                  aria-label="HMAC secret key"
                  value={hmacKey}
                  onChange={(e) => setHmacKey(e.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() =>
                    guard(async () => {
                      setHmacOut(await hmacHex(text, hmacKey, algo));
                      setVerifyResult("");
                    })
                  }
                >
                  Generate HMAC ({algo})
                </Button>
                {hmacOut && <CopyButton text={hmacOut} />}
              </div>
              {hmacOut && (
                <code className="block break-all rounded bg-zinc-50 px-2 py-1.5 font-mono text-xs dark:bg-zinc-950">
                  {hmacOut}
                </code>
              )}
              <Field
                label="Verify against (hex)"
                hint="Paste an expected HMAC; Benchcrate recomputes and compares."
              >
                <Input
                  className="font-mono"
                  aria-label="Expected HMAC hex"
                  value={verifyTarget}
                  onChange={(e) => setVerifyTarget(e.target.value)}
                />
              </Field>
              <div className="flex items-center gap-2">
                <Button
                  disabled={!verifyTarget}
                  onClick={() =>
                    guard(async () =>
                      setVerifyResult(
                        (await verifyHmac(text, hmacKey, verifyTarget, algo))
                          ? "✓ Match — HMAC is valid for this key and message."
                          : "✗ No match — message, key, algorithm or value differs.",
                      ),
                    )
                  }
                >
                  Verify
                </Button>
                {verifyResult && (
                  <span
                    role="status"
                    className={
                      verifyResult.startsWith("✓")
                        ? "text-sm text-emerald-600"
                        : "text-sm text-red-600"
                    }
                  >
                    {verifyResult}
                  </span>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="Hash a file">
            <div className="space-y-3">
              <p className="text-[13px] text-zinc-500">
                Reads the file into memory locally and shows both SHA-256 and SHA-512. Works best
                for modest files.
              </p>
              <Button onClick={() => fileRef.current?.click()}>Choose file…</Button>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                aria-label="File to hash"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onFile(f);
                  e.target.value = "";
                }}
              />
              {fileInfo.map((f) => (
                <div key={f.algo} className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-zinc-500">{f.algo}</p>
                    <code className="block break-all font-mono text-xs">{f.digest}</code>
                  </div>
                  <CopyButton text={f.digest} className="shrink-0" />
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="UUID v4" actions={<CopyButton text={uuids.join("\n")} label="Copy all" />}>
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <Field label="Count">
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    className="w-24"
                    aria-label="UUID count"
                    value={uuidCount}
                    onChange={(e) =>
                      setUuidCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))
                    }
                  />
                </Field>
                <Button
                  variant="primary"
                  className="mt-5"
                  onClick={() => setUuids(Array.from({ length: uuidCount }, () => newUuid()))}
                >
                  Generate
                </Button>
              </div>
              {uuids.length ? (
                <ul className="space-y-1 font-mono text-xs">
                  {uuids.map((u) => (
                    <li key={u} className="flex justify-between gap-2">
                      <span>{u}</span>
                      <CopyButton text={u} className="h-6 px-1.5 text-[11px]" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-zinc-500">No UUIDs yet.</p>
              )}
            </div>
          </Panel>

          <Panel title="Secure random bytes" actions={<CopyButton text={randomOut} />}>
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <Field label="Bytes (1–4096)">
                  <Input
                    type="number"
                    min={1}
                    max={4096}
                    className="w-32"
                    aria-label="Random byte count"
                    value={byteCount}
                    onChange={(e) => setByteCount(Number(e.target.value) || 16)}
                  />
                </Field>
                <Button
                  variant="primary"
                  className="mt-5"
                  onClick={() =>
                    guard(async () => setRandomOut(bytesToHex(secureRandomBytes(byteCount))))
                  }
                >
                  Generate hex
                </Button>
                <Button
                  className="mt-5"
                  onClick={() =>
                    guard(async () => setRandomOut(bytesToBase64(secureRandomBytes(byteCount))))
                  }
                >
                  Generate base64
                </Button>
              </div>
              {randomOut ? (
                <code className="block max-h-40 overflow-auto break-all rounded bg-zinc-50 px-2 py-1.5 font-mono text-xs dark:bg-zinc-950">
                  {randomOut}
                </code>
              ) : (
                <p className="text-sm text-zinc-500">
                  Uses <code className="font-mono text-xs">crypto.getRandomValues</code>.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
