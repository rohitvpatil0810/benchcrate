import { Plus, X } from "lucide-react";
import { Button, IconButton, Input } from "@/components/common/ui";
export interface KvRowItem {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

const emptyRow = (): KvRowItem => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  key: "",
  value: "",
  enabled: true,
});

export function KeyValueEditor({
  label,
  rows,
  onChange,
}: {
  label: string;
  rows: KvRowItem[];
  onChange: (rows: KvRowItem[]) => void;
}) {
  const update = (id: string, patch: Partial<KvRowItem>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[1.5rem_1fr_1fr_2rem] gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
        <span>On</span>
        <span>Key</span>
        <span>Value</span>
        <span className="sr-only">Remove</span>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[1.5rem_1fr_1fr_2rem] items-center gap-1.5">
          <input
            type="checkbox"
            checked={r.enabled}
            onChange={(e) => update(r.id, { enabled: e.target.checked })}
            aria-label={`${label} row enabled`}
            className="h-4 w-4"
          />
          <Input
            aria-label={`${label} key`}
            placeholder="Key"
            value={r.key}
            onChange={(e) => update(r.id, { key: e.target.value })}
            className="font-mono"
          />
          <Input
            aria-label={`${label} value`}
            placeholder="Value"
            value={r.value}
            onChange={(e) => update(r.id, { value: e.target.value })}
            className="font-mono"
          />
          <IconButton
            label={`Remove ${label} row`}
            onClick={() => onChange(rows.filter((x) => x.id !== r.id))}
          >
            <X size={14} />
          </IconButton>
        </div>
      ))}
      <Button
        variant="ghost"
        className="h-7 text-xs"
        onClick={() => onChange([...rows, emptyRow()])}
      >
        <Plus size={13} aria-hidden /> Add row
      </Button>
    </div>
  );
}
