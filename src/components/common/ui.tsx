import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import { Children, isValidElement, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { copyText, cx } from "@/lib/browser";

const base =
  "h-8 rounded-md px-3 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:pointer-events-none";

export function Button({
  className,
  variant = "secondary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const styles = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    secondary:
      "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800",
    ghost:
      "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
    danger:
      "border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950",
  }[variant];
  return <button type="button" className={cx(base, styles, className)} {...props} />;
}

export function IconButton({
  className,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "h-8 w-8 inline-flex items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
        className,
      )}
      {...props}
    />
  );
}

const fieldCls =
  "w-full rounded-md border border-zinc-300 bg-white px-2.5 text-[13px] text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1">
      <label
        htmlFor={htmlFor}
        className="block h-4 text-[11px] font-medium uppercase tracking-wide text-zinc-500"
      >
        {label}
      </label>
      {children}
      {/* Hint/error slot always reserves one line so controls in a row align
          whether or not a given field has a hint. Bare siblings in such rows
          should offset by mt-5 (label h-4 + space-y-1 gap) and use items-start. */}
      <p
        role={error ? "alert" : undefined}
        className={cx(
          "min-h-4 text-xs",
          error ? "text-red-600 dark:text-red-400" : "text-zinc-500",
        )}
      >
        {error ?? hint ?? ""}
      </p>
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(fieldCls, "h-8", className)} {...props} />;
}

export function TextArea({
  className,
  monospace,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { monospace?: boolean }) {
  return (
    <textarea
      className={cx(
        fieldCls,
        "py-2 leading-relaxed",
        monospace && "font-mono text-[12.5px]",
        className,
      )}
      {...props}
    />
  );
}

interface SelectOption {
  value: string;
  label: string;
  disabled: boolean;
}

/**
 * Custom dropdown (button + listbox) with the same props as a native
 * <select>. The opened native option list cannot be styled, so this renders
 * its own listbox: theme-aware, keyboard navigable (↑↓ ↵ Esc, type-ahead),
 * and dependency-free. `children` must be <option> elements.
 */
export function Select({
  className,
  value: valueProp,
  defaultValue,
  onChange,
  children,
  disabled,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const textOf = (node: ReactNode): string =>
    typeof node === "string" || typeof node === "number"
      ? String(node)
      : Array.isArray(node)
        ? node.map(textOf).join("")
        : isValidElement(node)
          ? textOf((node.props as { children?: ReactNode }).children)
          : "";
  const options: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === "option") {
      const p = child.props as { value?: string; disabled?: boolean; children?: ReactNode };
      const label = textOf(p.children);
      options.push({ value: p.value ?? label, label, disabled: Boolean(p.disabled) });
    }
  });

  const controlled = valueProp !== undefined;
  const [internal, setInternal] = useState<string>(String(defaultValue ?? ""));
  const current = controlled ? String(valueProp) : internal;
  const selected = options.find((o) => o.value === current) ?? options[0];

  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const triggerId = useId();

  const openList = () => {
    if (disabled) return;
    setHighlight(
      Math.max(
        0,
        options.findIndex((o) => o.value === (selected?.value ?? current)),
      ),
    );
    setOpen(true);
  };
  const closeList = (refocus = false) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  const choose = (opt: SelectOption) => {
    if (opt.disabled) return;
    if (!controlled) setInternal(opt.value);
    onChange?.({ target: { value: opt.value } } as unknown as React.ChangeEvent<HTMLSelectElement>);
    closeList(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const move = (dir: 1 | -1) => {
    setHighlight((h) => {
      let next = h;
      for (let step = 0; step < options.length; step++) {
        next = (next + dir + options.length) % options.length;
        if (!options[next]?.disabled) break;
      }
      return next;
    });
  };

  const isMono = className?.includes("font-mono");

  // A button's aria-label replaces its text content as the accessible name,
  // and the content is where the selected option is shown. Fold the current
  // value into the label ("Timezone: UTC") so assistive tech announces the
  // selection on the closed picker, not just the field name.
  const triggerLabel =
    ariaLabel && !ariaLabelledBy && selected ? `${ariaLabel}: ${selected.label}` : ariaLabel;

  return (
    <span ref={rootRef} className={cx("relative inline-block align-top", className ?? "w-full")}>
      <button
        ref={triggerRef}
        type="button"
        id={id ?? triggerId}
        disabled={disabled}
        aria-label={triggerLabel}
        aria-labelledby={ariaLabelledBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? closeList() : openList())}
        onKeyDown={(e) => {
          if (disabled) return;
          if (
            !open &&
            (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ")
          ) {
            e.preventDefault();
            openList();
          }
        }}
        className={cx(
          "flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-zinc-300 bg-white px-2.5 text-left text-[13px] text-zinc-900 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-500",
          isMono && "font-mono",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? "-"}</span>
        <ChevronDown
          size={14}
          aria-hidden
          className={cx("shrink-0 text-zinc-400 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={id ?? triggerId}
          tabIndex={-1}
          ref={(el) => el?.focus({ preventScroll: true })}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            } else if (e.key === "Home") {
              e.preventDefault();
              setHighlight(0);
            } else if (e.key === "End") {
              e.preventDefault();
              setHighlight(options.length - 1);
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              const opt = options[highlight];
              if (opt) choose(opt);
            } else if (e.key === "Escape") {
              e.preventDefault();
              closeList(true);
            } else if (e.key === "Tab") setOpen(false);
            else if (e.key.length === 1) {
              const idx = options.findIndex(
                (o, i) => i > highlight && o.label.toLowerCase().startsWith(e.key.toLowerCase()),
              );
              const first = options.findIndex((o) =>
                o.label.toLowerCase().startsWith(e.key.toLowerCase()),
              );
              const target = idx >= 0 ? idx : first;
              if (target >= 0) setHighlight(target);
            }
          }}
          className="hex-listbox absolute top-full left-0 z-50 mt-1 max-h-56 w-full min-w-full overflow-auto rounded-md border border-zinc-300 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          {options.length === 0 && (
            <li className="px-2 py-1.5 text-[13px] text-zinc-400">No options</li>
          )}
          {options.map((opt, i) => (
            <li
              key={`${opt.value}-${i}`}
              role="option"
              aria-selected={opt.value === selected?.value}
              aria-disabled={opt.disabled || undefined}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => choose(opt)}
              className={cx(
                "flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px]",
                opt.disabled && "cursor-not-allowed opacity-40",
                i === highlight && !opt.disabled
                  ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-700 dark:text-zinc-300",
                isMono && "font-mono text-xs",
              )}
            >
              <Check
                size={13}
                aria-hidden
                className={cx(
                  "shrink-0",
                  opt.value === selected?.value ? "opacity-100" : "opacity-0",
                )}
              />
              <span className="min-w-0 flex-1 truncate">{opt.label}</span>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-7 rounded px-2.5 text-xs font-medium",
            value === o.value
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Panel({
  title,
  actions,
  children,
  className,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "flex min-h-0 flex-col rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/40",
        className,
      )}
    >
      <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-3 dark:border-zinc-800">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{title}</h2>
        <div className="flex items-center gap-1">{actions}</div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>
    </section>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 py-10 text-center">
      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{title}</p>
      {hint && <p className="max-w-sm text-[13px] text-zinc-500">{hint}</p>}
    </div>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
    >
      {message}
    </p>
  );
}

export function CopyButton({
  text,
  label = "Copy",
  className,
}: {
  text: string | (() => string);
  label?: string;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1400);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <Button
      variant="ghost"
      className={className}
      aria-label={label}
      onClick={async () => {
        if (await copyText(typeof text === "function" ? text() : text)) setDone(true);
      }}
    >
      {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      <span>{done ? "Copied" : label}</span>
    </Button>
  );
}

export function KeyValue({
  label,
  value,
  mono = true,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-zinc-100 py-1.5 last:border-0 dark:border-zinc-800">
      <dt className="shrink-0 text-xs text-zinc-500">{label}</dt>
      <dd
        className={cx(
          "min-w-0 truncate text-right text-[13px] text-zinc-800 dark:text-zinc-200",
          mono && "font-mono text-xs",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
