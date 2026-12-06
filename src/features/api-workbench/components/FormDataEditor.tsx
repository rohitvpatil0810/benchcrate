import { Plus, X } from "lucide-react";
import { Button, IconButton, Input, Select } from "@/components/common/ui";
import type { FormField } from "../types/types";
import { emptyFormField } from "../utils/request";

export function FormDataEditor({
  fields,
  onChange,
}: {
  fields: FormField[];
  onChange: (fields: FormField[]) => void;
}) {
  const update = (id: string, patch: Partial<FormField>) =>
    onChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[1fr_6.5rem_1.6fr_2rem] gap-1.5 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
        <span>Key</span>
        <span>Type</span>
        <span>Value</span>
        <span className="sr-only">Remove</span>
      </div>
      {fields.map((f) => (
        <div key={f.id} className="grid grid-cols-[1fr_6.5rem_1.6fr_2rem] items-center gap-1.5">
          <Input
            aria-label="Form field key"
            placeholder="Field name"
            value={f.key}
            onChange={(e) => update(f.id, { key: e.target.value })}
            className="font-mono"
          />
          <Select
            aria-label="Form field type"
            className="w-full"
            value={f.kind}
            onChange={(e) => update(f.id, { kind: e.target.value as FormField["kind"] })}
          >
            <option value="text">Text</option>
            <option value="file">File</option>
          </Select>
          {f.kind === "file" ? (
            <div className="flex min-w-0 items-center gap-2">
              <input
                type="file"
                aria-label={`File for field ${f.key || "unnamed"}`}
                onChange={(e) => update(f.id, { file: e.target.files?.[0] })}
                className="w-full min-w-0 text-xs text-zinc-500 file:mr-2 file:h-7 file:cursor-pointer file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-2 file:text-[12px] file:text-zinc-700 hover:file:border-zinc-400 dark:border-zinc-700 dark:file:border-zinc-700 dark:file:bg-zinc-900 dark:file:text-zinc-300"
              />
              {f.file && (
                <span className="shrink-0 font-mono text-[11px] text-zinc-400">{f.file.name}</span>
              )}
            </div>
          ) : (
            <Input
              aria-label={`Value for field ${f.key || "unnamed"}`}
              placeholder="Value"
              value={f.value}
              onChange={(e) => update(f.id, { value: e.target.value })}
              className="font-mono"
            />
          )}
          <IconButton
            label="Remove form field"
            onClick={() => onChange(fields.filter((x) => x.id !== f.id))}
          >
            <X size={14} />
          </IconButton>
        </div>
      ))}
      <Button
        variant="ghost"
        className="h-7 text-xs"
        onClick={() => onChange([...fields, emptyFormField()])}
      >
        <Plus size={13} aria-hidden /> Add field
      </Button>
    </div>
  );
}
