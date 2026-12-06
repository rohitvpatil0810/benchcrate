import { describe, expect, it } from "vitest";
import {
  buildPalette,
  contrastRatio,
  gradientCss,
  hslToRgb,
  parseColor,
  parseHex,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  wcagGrades,
} from "./color";

describe("color lab", () => {
  it("parses hex shorthand/full and css functions", () => {
    expect(parseHex("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex("#2563eb")).toEqual({ r: 37, g: 99, b: 235 });
    expect(parseColor("rgb(37, 99, 235)")).toEqual({ r: 37, g: 99, b: 235 });
    expect(parseColor("nope")).toBeNull();
  });
  it("round-trips RGB ↔ HSL and RGB → HSV", () => {
    const rgb = { r: 37, g: 99, b: 235 };
    const back = hslToRgb(rgbToHsl(rgb));
    expect(Math.abs(back.r - rgb.r)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.b - rgb.b)).toBeLessThanOrEqual(1);
    expect(rgbToHsv(rgb).h).toBeGreaterThan(200);
    expect(rgbToHex(rgb)).toBe("#2563eb");
  });
  it("builds complementary + triadic palettes and computes WCAG contrast", () => {
    const p = buildPalette(parseHex("#ff0000")!);
    expect(p.complementary).toBe("#00ffff");
    expect(p.triadic).toContain("#00ff00");
    const white = parseHex("#ffffff")!,
      black = parseHex("#000000")!;
    expect(contrastRatio(black, white)).toBeCloseTo(21, 0);
    expect(wcagGrades(21).aaaNormal).toBe(true);
    expect(wcagGrades(2).aaLarge).toBe(false);
    expect(gradientCss("#000000", "#ffffff", 90)).toBe("linear-gradient(90deg, #000000, #ffffff)");
  });
});
