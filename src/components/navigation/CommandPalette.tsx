import { useEffect, useMemo, useRef, useState } from "react";
import { Moon, Search, Sun } from "lucide-react";
import { MODULES, type ModuleId } from "@/app/registry";
import { cx } from "@/lib/browser";

interface PaletteProps {
  open: boolean;
  onClose: () => void;
  onOpen: (id: ModuleId) => void;
  dark: boolean;
  onToggleTheme: () => void;
}

export function CommandPalette({ open, onClose, onOpen, dark, onToggleTheme }: PaletteProps) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const mods = MODULES.filter(
      (m) => !q || `${m.title} ${m.keywords}`.toLowerCase().includes(q),
    ).map((m) => ({
      kind: "module" as const,
      id: m.id as ModuleId,
      title: m.title,
      meta: m.icon,
      hint: m.description,
    }));
    const actions = [
      {
        kind: "action" as const,
        id: "theme" as ModuleId,
        title: dark ? "Switch to light theme" : "Switch to dark theme",
        meta: dark ? Sun : Moon,
        hint: "Appearance",
      },
    ].filter((a) => !q || a.title.toLowerCase().includes(q));
    return [...mods, ...actions];
  }, [query, dark]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  if (!open) return null;

  const choose = (i: number) => {
    const item = items[i];
    if (!item) return;
    if (item.kind === "action") onToggleTheme();
    else onOpen(item.id);
    setQuery("");
    setIndex(0);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/40 px-4 pt-[12vh]"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-200 px-3 dark:border-zinc-800">
          <Search size={16} className="text-zinc-400" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(index);
              } else if (e.key === "Escape") onClose();
            }}
            placeholder="Jump to a tool or action…"
            className="palette-search h-11 w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
            aria-label="Search tools and actions"
          />
          <kbd className="rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:border-zinc-700">
            esc
          </kbd>
        </div>
        <ul role="listbox" className="max-h-80 overflow-auto p-1.5">
          {items.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-zinc-500">
              No matches for “{query}”.
            </li>
          )}
          {items.map((item, i) => {
            const Icon = item.meta;
            return (
              <li key={`${item.kind}-${item.id}-${item.title}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === index}
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => choose(i)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left",
                    i === index && "bg-zinc-100 dark:bg-zinc-800",
                  )}
                >
                  <Icon size={16} className="shrink-0 text-zinc-500" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{item.title}</span>
                    <span className="block truncate text-xs text-zinc-500">{item.hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-zinc-200 px-3 py-2 text-[11px] text-zinc-500 dark:border-zinc-800">
          ↑↓ navigate · ↵ open · <kbd>Ctrl/⌘ K</kbd> palette · <kbd>Alt 1–8</kbd> jump to tool ·{" "}
          <kbd>Alt T</kbd> theme
        </p>
      </div>
    </div>
  );
}
