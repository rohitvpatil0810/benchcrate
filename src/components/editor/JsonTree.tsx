import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { CopyButton } from "@/components/common/ui";
import { cx } from "@/lib/browser";
/** Structural JSON value (features pass their own equivalent types). */
export type JsonTreeValue =
  string | number | boolean | null | JsonTreeValue[] | { [k: string]: JsonTreeValue };

function scalarLabel(v: JsonTreeValue): string {
  if (v === null) return "null";
  if (typeof v === "string") return JSON.stringify(v);
  return String(v);
}
function scalarClass(v: JsonTreeValue): string {
  if (v === null) return "text-zinc-400";
  if (typeof v === "string") return "text-emerald-700 dark:text-emerald-400";
  if (typeof v === "number") return "text-amber-700 dark:text-amber-400";
  return "text-violet-700 dark:text-violet-400";
}

function TreeNode({
  name,
  value,
  path,
  depth,
}: {
  name: string;
  value: JsonTreeValue;
  path: string;
  depth: number;
}) {
  const isObj = value !== null && typeof value === "object";
  const entries: Array<[string, JsonTreeValue]> = isObj
    ? Array.isArray(value)
      ? value.map((v, i) => [String(i), v])
      : Object.entries(value)
    : [];
  const [open, setOpen] = useState(depth < 2);
  return (
    <div className="font-mono text-xs leading-5">
      <div className="flex items-center gap-1 rounded px-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
        {isObj ? (
          <button
            type="button"
            aria-label={open ? "Collapse" : "Expand"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="shrink-0 text-zinc-400"
          >
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        ) : (
          <span className="w-[13px] shrink-0" />
        )}
        <span className="text-zinc-600 dark:text-zinc-300">{name}</span>
        {!isObj ? (
          <span className={cx("truncate", scalarClass(value))}>{scalarLabel(value)}</span>
        ) : (
          <span className="text-zinc-400">
            {Array.isArray(value) ? `[${value.length}]` : `{${entries.length}}`}
          </span>
        )}
        <span className="ml-auto flex shrink-0 gap-0.5 opacity-60">
          <CopyButton label="Path" text={path} className="h-6 px-1.5 text-[11px]" />
          <CopyButton
            label="Value"
            text={JSON.stringify(value)}
            className="h-6 px-1.5 text-[11px]"
          />
        </span>
      </div>
      {isObj && open && (
        <div className="ml-4 border-l border-zinc-200 pl-1 dark:border-zinc-800">
          {entries.length === 0 ? (
            <p className="px-1 text-zinc-400">empty</p>
          ) : (
            entries.map(([k, v]) => (
              <TreeNode
                key={k}
                name={k}
                value={v}
                path={Array.isArray(value) ? `${path}[${k}]` : `${path}.${k}`}
                depth={depth + 1}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function JsonTree({ value }: { value: JsonTreeValue }) {
  return <TreeNode name="$" value={value} path="$" depth={0} />;
}
