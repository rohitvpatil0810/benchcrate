import { useMemo, useState } from "react";
import { Button, CopyButton, Field, Input, Panel } from "@/components/common/ui";
import {
  buildPalette,
  contrastRatio,
  gradientCss,
  hslToRgb,
  hsvToRgb,
  parseColor,
  parseHex,
  rgbToCss,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  wcagGrades,
  type RGB,
} from "../utils/color";

function Swatch({ hex, label }: { hex: string; label?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div
        className="h-12 rounded-md border border-zinc-200 dark:border-zinc-700"
        style={{ background: hex }}
        aria-hidden
      />
      <span className="truncate font-mono text-[11px]">{label ?? hex}</span>
      <CopyButton text={hex} label="Copy" className="h-6 justify-start px-1 text-[11px]" />
    </div>
  );
}

function Badge({ ok, children }: { ok: boolean; children: string }) {
  return (
    <span
      className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium ${ok ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"}`}
    >
      {ok ? "✓" : "✗"} {children}
    </span>
  );
}

export function ColorLab() {
  const [rgb, setRgb] = useState<RGB>({ r: 37, g: 99, b: 235 });
  const [hexText, setHexText] = useState("#2563eb");
  const [fg, setFg] = useState("#111827");
  const [bg, setBg] = useState("#ffffff");
  const [gradFrom, setGradFrom] = useState("#2563eb");
  const [gradTo, setGradTo] = useState("#10b981");
  const [angle, setAngle] = useState(90);

  const hsl = rgbToHsl(rgb);
  const hsv = rgbToHsv(rgb);
  const hex = rgbToHex(rgb);
  const palette = useMemo(() => buildPalette(rgb), [rgb]);
  const fgRgb = parseColor(fg);
  const bgRgb = parseColor(bg);
  const ratio = fgRgb && bgRgb ? contrastRatio(fgRgb, bgRgb) : 0;
  const grades = wcagGrades(ratio);
  const grad = gradientCss(gradFrom, gradTo, angle);

  const applyHex = (v: string) => {
    setHexText(v);
    const parsed = parseHex(v);
    if (parsed) setRgb(parsed);
  };

  return (
    <div className="h-full overflow-auto p-3 md:p-4">
      <div className="mx-auto grid max-w-6xl gap-3">
        <div className="grid gap-3 lg:grid-cols-[22rem_1fr]">
          <Panel title="Color picker & conversions">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Color picker"
                  value={hex}
                  onChange={(e) => {
                    setHexText(e.target.value);
                    const p = parseHex(e.target.value);
                    if (p) setRgb(p);
                  }}
                  className="h-10 w-16 cursor-pointer rounded border border-zinc-300 bg-transparent dark:border-zinc-700"
                />
                <Field label="HEX">
                  <Input
                    className="w-32 font-mono"
                    aria-label="Hex color"
                    value={hexText}
                    onChange={(e) => applyHex(e.target.value)}
                  />
                </Field>
                <div
                  className="ml-auto h-10 w-16 rounded border border-zinc-200 dark:border-zinc-700"
                  style={{ background: hex }}
                  aria-hidden
                />
              </div>

              <div className="space-y-1.5">
                {(["r", "g", "b"] as const).map((k) => (
                  <label key={k} className="flex items-center gap-2 text-xs">
                    <span className="w-3 font-mono uppercase">{k}</span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={rgb[k]}
                      aria-label={`${k} channel`}
                      onChange={(e) => setRgb({ ...rgb, [k]: Number(e.target.value) })}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="w-8 text-right font-mono">{rgb[k]}</span>
                  </label>
                ))}
                <label className="flex items-center gap-2 text-xs">
                  <span className="w-3 font-mono">H</span>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={hsl.h}
                    aria-label="Hue"
                    onChange={(e) => setRgb(hslToRgb({ ...hsl, h: Number(e.target.value) }))}
                    className="flex-1 accent-blue-600"
                  />
                  <span className="w-8 text-right font-mono">{hsl.h}°</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <span className="w-3 font-mono">S</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(hsl.s * 100)}
                    aria-label="Saturation"
                    onChange={(e) => setRgb(hslToRgb({ ...hsl, s: Number(e.target.value) / 100 }))}
                    className="flex-1 accent-blue-600"
                  />
                  <span className="w-8 text-right font-mono">{Math.round(hsl.s * 100)}%</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <span className="w-3 font-mono">L</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(hsl.l * 100)}
                    aria-label="Lightness"
                    onChange={(e) => setRgb(hslToRgb({ ...hsl, l: Number(e.target.value) / 100 }))}
                    className="flex-1 accent-blue-600"
                  />
                  <span className="w-8 text-right font-mono">{Math.round(hsl.l * 100)}%</span>
                </label>
              </div>

              <dl className="space-y-1 font-mono text-xs">
                {[
                  ["HEX", hex],
                  ["RGB", rgbToCss(rgb)],
                  [
                    "HSL",
                    `hsl(${hsl.h}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`,
                  ],
                  [
                    "HSV",
                    `hsv(${hsv.h}, ${Math.round(hsv.s * 100)}%, ${Math.round(hsv.v * 100)}%)`,
                  ],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 rounded border border-zinc-100 px-2 py-1.5 dark:border-zinc-800"
                  >
                    <dt className="text-zinc-400">{k}</dt>
                    <dd className="break-all">{v}</dd>
                    <CopyButton text={v} className="h-6 shrink-0 px-1.5 text-[11px]" />
                  </div>
                ))}
              </dl>
              <p className="text-xs text-zinc-400">
                HSV read-only here. Hue/saturation/lightness sliders edit via HSL.
              </p>
              {(() => {
                const back = hsvToRgb(hsv);
                return <p className="sr-only">HSV converts back to {rgbToHex(back)}</p>;
              })()}
            </div>
          </Panel>

          <div className="flex flex-col gap-3">
            <Panel title="Palette">
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                    Complementary
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Swatch hex={palette.base} label={`Base ${palette.base}`} />
                    <Swatch hex={palette.complementary} label="Complement" />
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                    Analogous
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {palette.analogous.map((c) => (
                      <Swatch key={c} hex={c} />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                    Triadic
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {palette.triadic.map((c) => (
                      <Swatch key={c} hex={c} />
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                      Shades (darker)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {palette.shades.map((c) => (
                        <Swatch key={c} hex={c} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                      Tints (lighter)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {palette.tints.map((c) => (
                        <Swatch key={c} hex={c} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Make base current color" actions={<CopyButton text={hex} />}>
              <div className="flex flex-wrap gap-1.5">
                {["#2563eb", "#059669", "#dc2626", "#d97706", "#7c3aed", "#111827"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Set base color ${c}`}
                    onClick={() => {
                      const p = parseHex(c);
                      if (p) {
                        setRgb(p);
                        setHexText(c);
                      }
                    }}
                    className="h-8 w-10 rounded border border-zinc-200 dark:border-zinc-700"
                    style={{ background: c }}
                  />
                ))}
                <span className="self-center text-xs text-zinc-400">
                  Quick presets — palette updates automatically.
                </span>
              </div>
            </Panel>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="WCAG contrast checker">
            <div className="space-y-3">
              <div className="flex flex-wrap items-start gap-2">
                <Field label="Text color">
                  <div className="flex gap-1">
                    <input
                      type="color"
                      aria-label="Text color picker"
                      value={parseHex(fg) ? fg : "#111827"}
                      onChange={(e) => setFg(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700"
                    />
                    <Input
                      className="w-28 font-mono"
                      aria-label="Text color"
                      value={fg}
                      onChange={(e) => setFg(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Background">
                  <div className="flex gap-1">
                    <input
                      type="color"
                      aria-label="Background color picker"
                      value={parseHex(bg) ? bg : "#ffffff"}
                      onChange={(e) => setBg(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700"
                    />
                    <Input
                      className="w-28 font-mono"
                      aria-label="Background color"
                      value={bg}
                      onChange={(e) => setBg(e.target.value)}
                    />
                  </div>
                </Field>
                <Button
                  variant="ghost"
                  className="mt-5"
                  onClick={() => {
                    setFg(bg);
                    setBg(fg);
                  }}
                >
                  Swap
                </Button>
              </div>
              {fgRgb && bgRgb ? (
                <>
                  <div
                    className="rounded-md border border-zinc-200 p-3 dark:border-zinc-700"
                    style={{ background: bg, color: fg }}
                  >
                    <p className="text-sm font-medium">Sample text — The quick brown fox</p>
                    <p className="text-xs">
                      Small text (needs 4.5:1 for AA) ·{" "}
                      <span className="text-base font-semibold">Large text</span> (needs 3:1)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{ratio.toFixed(2)} : 1</span>
                    <Badge ok={grades.aaNormal}>AA normal</Badge>
                    <Badge ok={grades.aaLarge}>AA large</Badge>
                    <Badge ok={grades.aaaNormal}>AAA normal</Badge>
                    <Badge ok={grades.aaaLarge}>AAA large</Badge>
                  </div>
                </>
              ) : (
                <p role="alert" className="text-sm text-red-600">
                  Enter valid colors (#hex, rgb() or hsl()).
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Gradient generator" actions={<CopyButton text={grad} label="Copy CSS" />}>
            <div className="space-y-3">
              <div
                className="h-16 rounded-md border border-zinc-200 dark:border-zinc-700"
                style={{ background: grad }}
                aria-hidden
              />
              <div className="flex flex-wrap items-end gap-2">
                <Field label="From">
                  <div className="flex gap-1">
                    <input
                      type="color"
                      aria-label="Gradient start color"
                      value={parseHex(gradFrom) ? rgbToHex(parseHex(gradFrom)!) : "#2563eb"}
                      onChange={(e) => setGradFrom(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700"
                    />
                    <Input
                      className="w-28 font-mono"
                      aria-label="Gradient start"
                      value={gradFrom}
                      onChange={(e) => setGradFrom(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="To">
                  <div className="flex gap-1">
                    <input
                      type="color"
                      aria-label="Gradient end color"
                      value={parseHex(gradTo) ? rgbToHex(parseHex(gradTo)!) : "#10b981"}
                      onChange={(e) => setGradTo(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700"
                    />
                    <Input
                      className="w-28 font-mono"
                      aria-label="Gradient end"
                      value={gradTo}
                      onChange={(e) => setGradTo(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label={`Angle ${angle}°`}>
                  <Input
                    type="number"
                    min={0}
                    max={360}
                    className="w-24"
                    aria-label="Gradient angle"
                    value={angle}
                    onChange={(e) => setAngle(Number(e.target.value) || 0)}
                  />
                </Field>
              </div>
              <code className="block break-all rounded bg-zinc-50 px-2 py-1.5 font-mono text-xs dark:bg-zinc-950">
                {grad}
              </code>
              <div className="flex gap-1.5">
                <Button variant="ghost" className="h-7 text-xs" onClick={() => setAngle(90)}>
                  → 90°
                </Button>
                <Button variant="ghost" className="h-7 text-xs" onClick={() => setAngle(135)}>
                  ↘ 135°
                </Button>
                <Button variant="ghost" className="h-7 text-xs" onClick={() => setAngle(45)}>
                  ↗ 45°
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
