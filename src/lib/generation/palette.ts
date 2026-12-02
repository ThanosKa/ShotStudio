import { sampleIconPixels } from "@/lib/generation/upscale";
import type { SetPalette } from "./prompts";

export const FALLBACK_ACCENT = "#FF5A36";

const MIN_INK_CONTRAST = 4.5;
const MIN_SHARE = 0.005;
const MIN_ACCENT_SATURATION = 0.4;
const MIN_ACCENT_DISTANCE = 64;

type Rgb = { r: number; g: number; b: number };
type Swatch = { color: Rgb; count: number };

function hex({ r, g, b }: Rgb): string {
  return `#${[r, g, b]
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.039_28 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance({ r, g, b }: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast({ a, b }: { a: Rgb; b: Rgb }): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

function saturation({ r, g, b }: Rgb): number {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
}

function distance({ a, b }: { a: Rgb; b: Rgb }): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function swatches(rgba: Uint8Array): Swatch[] {
  const bins = new Map<number, Map<number, number>>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if ((rgba[i + 3] ?? 0) < 128) continue;
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const bin = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const exact = (r << 16) | (g << 8) | b;
    const colors = bins.get(bin) ?? new Map<number, number>();
    colors.set(exact, (colors.get(exact) ?? 0) + 1);
    bins.set(bin, colors);
  }
  return [...bins.values()]
    .map((colors) => {
      let top = 0;
      let topCount = 0;
      let count = 0;
      for (const [color, n] of colors) {
        count += n;
        if (n > topCount) [top, topCount] = [color, n];
      }
      return {
        color: { r: (top >> 16) & 255, g: (top >> 8) & 255, b: top & 255 },
        count,
      };
    })
    .sort((x, y) => y.count - x.count);
}

export function paletteFromPixels(rgba: Uint8Array): SetPalette {
  const all = swatches(rgba);
  const total = all.reduce((sum, s) => sum + s.count, 0);
  const background = all[0]?.color ?? { r: 255, g: 255, b: 255 };
  const candidates = all
    .filter((s) => s.count >= total * MIN_SHARE)
    .map((s) => s.color);

  const black = { r: 0, g: 0, b: 0 };
  const white = { r: 255, g: 255, b: 255 };
  const ink =
    candidates
      .filter((c) => contrast({ a: c, b: background }) >= MIN_INK_CONTRAST)
      .sort((x, y) => luminance(x) - luminance(y))[0] ??
    (contrast({ a: black, b: background }) >=
    contrast({ a: white, b: background })
      ? black
      : white);

  const accent = candidates
    .filter(
      (c) =>
        saturation(c) >= MIN_ACCENT_SATURATION &&
        distance({ a: c, b: background }) >= MIN_ACCENT_DISTANCE &&
        distance({ a: c, b: ink }) >= MIN_ACCENT_DISTANCE,
    )
    .sort((x, y) => saturation(y) - saturation(x))[0];

  return {
    background: hex(background),
    ink: hex(ink),
    accent: accent ? hex(accent) : FALLBACK_ACCENT,
  };
}

export async function setPaletteFromIcon(icon: Buffer): Promise<SetPalette> {
  return paletteFromPixels(await sampleIconPixels(icon));
}
