import { useEffect, useMemo, useState } from "react";
import {
  CopyButton,
  EmptyState,
  ErrorNotice,
  Field,
  Input,
  KeyValue,
  Panel,
  Select,
} from "@/components/common/ui";
import {
  LOCAL_ZONE,
  addToEpoch,
  durationBetween,
  formatInZone,
  isoInZone,
  parseUnixInput,
  parseWallTimeInput,
  relativeTime,
  supportedZones,
  toDateTimeLocalValue,
  type TimeUnit,
} from "../utils/time";

const UNITS: TimeUnit[] = ["seconds", "minutes", "hours", "days", "weeks", "months", "years"];

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1">
      <div className="min-w-0 flex-1">
        <KeyValue label={label} value={value} mono={false} />
      </div>
      <CopyButton text={value} label="Copy" className="h-6 shrink-0 px-1.5 text-[11px]" />
    </div>
  );
}

export function TimeStudio() {
  const [zone, setZone] = useState(LOCAL_ZONE);
  const zones = useMemo(() => supportedZones(), []);
  const [unixInput, setUnixInput] = useState("1767225600");
  const [wallInput, setWallInput] = useState("2026-01-15T09:00");
  const [baseInput, setBaseInput] = useState("2026-01-15T09:00");
  const [amount, setAmount] = useState("3");
  const [unit, setUnit] = useState<TimeUnit>("days");
  const [fromInput, setFromInput] = useState("2026-01-15T09:00");
  const [toInput, setToInput] = useState("2026-01-16T10:30");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const unix = useMemo(() => parseUnixInput(unixInput), [unixInput]);
  const wallTs = useMemo(() => parseWallTimeInput(wallInput, zone), [wallInput, zone]);
  const baseTs = useMemo(() => parseWallTimeInput(baseInput, zone), [baseInput, zone]);
  const arithTs = useMemo(
    () => (baseTs !== undefined ? addToEpoch(baseTs, Number(amount) || 0, unit, zone) : undefined),
    [baseTs, amount, unit, zone],
  );
  const fromTs = useMemo(() => parseWallTimeInput(fromInput, zone), [fromInput, zone]);
  const toTs = useMemo(() => parseWallTimeInput(toInput, zone), [toInput, zone]);
  const duration = useMemo(
    () => (fromTs !== undefined && toTs !== undefined ? durationBetween(fromTs, toTs) : undefined),
    [fromTs, toTs],
  );

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto flex max-w-5xl flex-col gap-3">
        <div className="flex flex-wrap items-start gap-2">
          <Field label="Timezone" hint="All conversions below use this zone unless shown in UTC.">
            <Select
              aria-label="Timezone"
              className="w-64"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </Select>
          </Field>
          <span className="mt-6 font-mono text-xs text-zinc-400">local: {LOCAL_ZONE()}</span>
        </div>

        <Panel
          title="Live now"
          actions={<CopyButton text={String(Math.floor(now / 1000))} label="Copy seconds" />}
        >
          <div className="grid gap-x-6 sm:grid-cols-2">
            <CopyRow label="Unix (seconds)" value={String(Math.floor(now / 1000))} />
            <CopyRow label="Unix (milliseconds)" value={String(now)} />
            <CopyRow label={zone} value={formatInZone(now, zone)} />
            <CopyRow label="UTC (ISO)" value={new Date(now).toISOString()} />
          </div>
          <p className="pt-1 font-mono text-xs text-zinc-400" aria-live="off">
            {relativeTime(now, now)} · {formatInZone(now, "UTC")}
          </p>
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="Unix timestamp → date">
            <div className="space-y-3">
              <Field
                label="Timestamp"
                hint="Seconds (10 digits) or milliseconds (13 digits) are auto-detected."
                error={unix.error}
              >
                <Input
                  aria-label="Unix timestamp"
                  className="font-mono"
                  value={unixInput}
                  onChange={(e) => setUnixInput(e.target.value)}
                  inputMode="numeric"
                />
              </Field>
              {unix.ms !== undefined ? (
                <div>
                  <p className="pb-1 text-xs text-zinc-400">
                    Detected:{" "}
                    <span className="font-mono font-medium text-zinc-600 dark:text-zinc-300">
                      {unix.unit}
                    </span>{" "}
                    · {relativeTime(unix.ms, now)}
                  </p>
                  <CopyRow label={zone} value={formatInZone(unix.ms, zone)} />
                  <CopyRow label="ISO in zone" value={isoInZone(unix.ms, zone)} />
                  <CopyRow label="UTC (ISO)" value={new Date(unix.ms).toISOString()} />
                  <CopyRow label="UTC (RFC 2822)" value={new Date(unix.ms).toUTCString()} />
                  <CopyRow label="Seconds" value={String(Math.floor(unix.ms / 1000))} />
                  <CopyRow label="Milliseconds" value={String(unix.ms)} />
                </div>
              ) : (
                <EmptyState
                  title="No valid timestamp"
                  hint="Enter seconds like 1767225600 or milliseconds like 1767225600000."
                />
              )}
            </div>
          </Panel>

          <Panel title="Date → Unix timestamp">
            <div className="space-y-3">
              <Field
                label={`Wall time in ${zone}`}
                hint="Interpreted as local wall-clock time in the selected zone (DST-aware)."
              >
                <Input
                  type="datetime-local"
                  aria-label="Date and time"
                  value={wallInput}
                  onChange={(e) => setWallInput(e.target.value)}
                />
              </Field>
              {wallTs !== undefined ? (
                <div>
                  <CopyRow label="Seconds" value={String(Math.floor(wallTs / 1000))} />
                  <CopyRow label="Milliseconds" value={String(wallTs)} />
                  <CopyRow label="UTC (ISO)" value={new Date(wallTs).toISOString()} />
                  <CopyRow label="Relative" value={relativeTime(wallTs, now)} />
                </div>
              ) : (
                <ErrorNotice message="Could not parse that date/time in the selected timezone." />
              )}
            </div>
          </Panel>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="Date arithmetic">
            <div className="space-y-3">
              <Field label={`Base wall time (${zone})`}>
                <Input
                  type="datetime-local"
                  aria-label="Base date and time"
                  value={baseInput}
                  onChange={(e) => setBaseInput(e.target.value)}
                />
              </Field>
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Amount (negative allowed)">
                  <Input
                    type="number"
                    aria-label="Amount"
                    className="w-28"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </Field>
                <Field label="Unit">
                  <Select
                    aria-label="Arithmetic unit"
                    className="w-36"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as TimeUnit)}
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              {arithTs !== undefined ? (
                <div>
                  <CopyRow
                    label="Result in zone"
                    value={`${formatInZone(arithTs, zone)} (${relativeTime(arithTs, now)})`}
                  />
                  <CopyRow label="ISO in zone" value={isoInZone(arithTs, zone)} />
                  <CopyRow label="Unix seconds" value={String(Math.floor(arithTs / 1000))} />
                </div>
              ) : (
                <EmptyState title="Invalid base date" hint="Pick a valid base date/time above." />
              )}
              <p className="text-xs text-zinc-500">
                Days/weeks/months/years keep the same wall-clock time across DST; smaller units are
                exact elapsed time.
              </p>
            </div>
          </Panel>

          <Panel title="Duration between moments">
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label={`From (${zone})`}>
                  <Input
                    type="datetime-local"
                    aria-label="From date and time"
                    value={fromInput}
                    onChange={(e) => setFromInput(e.target.value)}
                  />
                </Field>
                <Field label="To">
                  <Input
                    type="datetime-local"
                    aria-label="To date and time"
                    value={toInput}
                    onChange={(e) => setToInput(e.target.value)}
                  />
                </Field>
              </div>
              {duration ? (
                <div>
                  <CopyRow
                    label="Duration"
                    value={`${duration.days}d ${duration.hours}h ${duration.minutes}m ${duration.seconds}s`}
                  />
                  <KeyValue
                    label="Total seconds"
                    value={duration.totalSeconds.toLocaleString()}
                    mono={false}
                  />
                  <KeyValue
                    label="From (zone)"
                    value={fromTs !== undefined ? toDateTimeLocalValue(fromTs, zone) : "-"}
                  />
                  <KeyValue
                    label="To (zone)"
                    value={toTs !== undefined ? toDateTimeLocalValue(toTs, zone) : "-"}
                  />
                </div>
              ) : (
                <EmptyState
                  title="Invalid range"
                  hint="Both endpoints must be valid wall times in the selected zone."
                />
              )}
            </div>
          </Panel>
        </div>

        <p className="text-xs leading-relaxed text-zinc-500">
          Nonexistent wall times during spring-forward gaps (e.g. 02:30 on the DST jump day) resolve
          using the post-transition offset; ambiguous fall-back times pick the first occurrence.
          Leap years and month lengths follow the proleptic Gregorian calendar via native{" "}
          <code className="font-mono">Date</code>/<code className="font-mono">Intl</code>.
        </p>
      </div>
    </div>
  );
}
