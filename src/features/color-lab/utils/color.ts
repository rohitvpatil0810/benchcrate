export interface RGB {
  r: number;
  g: number;
  b: number;
}
export interface HSL {
  h: number;
  s: number;
  l: number;
}
export interface HSV {
  h: number;
  s: number;
  v: number;
}

const clamp255 = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

export function parseHex(input: string): RGB | null {
  const m = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(input.trim());
  if (!m) return null;
  let hex = m[1];
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

export function parseColor(input: string): RGB | null {
  const hex = parseHex(input.trim());
  if (hex) return hex;
  const rgbM = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(input.trim());
  if (rgbM) return { r: clamp255(+rgbM[1]), g: clamp255(+rgbM[2]), b: clamp255(+rgbM[3]) };
  const hslM = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/.exec(input.trim());
  if (hslM) return hslToRgb({ h: +hslM[1] % 360, s: +hslM[2] / 100, l: +hslM[3] / 100 });
  return null;
}

export const rgbToHex = ({ r, g, b }: RGB) =>
  `#${[r, g, b].map((n) => clamp255(n).toString(16).padStart(2, "0")).join("")}`;
export const rgbToCss = ({ r, g, b }: RGB) => `rgb(${clamp255(r)}, ${clamp255(g)}, ${clamp255(b)})`;

export function rgbToHsl({ r, g, b }: RGB): HSL {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h: Math.round(h), s: +(s * 100).toFixed(1) / 100, l: +(l * 100).toFixed(1) / 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return {
    r: clamp255((rgb[0] + m) * 255),
    g: clamp255((rgb[1] + m) * 255),
    b: clamp255((rgb[2] + m) * 255),
  };
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h: Math.round(h), s: max ? +((d / max) * 100).toFixed(1) / 100 : 0, v: +max.toFixed(3) };
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  h = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return {
    r: clamp255((rgb[0] + m) * 255),
    g: clamp255((rgb[1] + m) * 255),
    b: clamp255((rgb[2] + m) * 255),
  };
}

const shiftHue = (rgb: RGB, deg: number): RGB => {
  const hsl = rgbToHsl(rgb);
  return hslToRgb({ h: hsl.h + deg, s: hsl.s, l: hsl.l });
};

export interface Palette {
  base: string;
  complementary: string;
  analogous: string[];
  triadic: string[];
  shades: string[];
  tints: string[];
}
export function buildPalette(rgb: RGB): Palette {
  const hsl = rgbToHsl(rgb);
  const at = (l: number, s = hsl.s) => rgbToHex(hslToRgb({ h: hsl.h, s, l }));
  return {
    base: rgbToHex(rgb),
    complementary: rgbToHex(shiftHue(rgb, 180)),
    analogous: [rgbToHex(shiftHue(rgb, -30)), rgbToHex(rgb), rgbToHex(shiftHue(rgb, 30))],
    triadic: [rgbToHex(rgb), rgbToHex(shiftHue(rgb, 120)), rgbToHex(shiftHue(rgb, 240))],
    shades: [0.15, 0.3, 0.45].map((l) => at(Math.max(0.05, hsl.l - l + 0.15))),
    tints: [0.6, 0.75, 0.9].map((l) => at(Math.min(0.95, hsl.l + l - hsl.l * 0.75 + 0.05))),
  };
}

export function relativeLuminance({ r, g, b }: RGB): number {
  const f = (c: number) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
export function wcagGrades(ratio: number) {
  return {
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}
export function gradientCss(fromHex: string, toHex: string, angle: number): string {
  return `linear-gradient(${angle}deg, ${fromHex}, ${toHex})`;
}
