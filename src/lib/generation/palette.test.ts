import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { FALLBACK_ACCENT, setPaletteFromIcon } from "./palette";

type Block = { color: string; left: number; top: number; size: number };

async function icon({
  background,
  blocks = [],
}: {
  background: string;
  blocks?: Block[];
}): Promise<Buffer> {
  const tiles = await Promise.all(
    blocks.map(async (b) => ({
      input: await sharp({
        create: {
          width: b.size,
          height: b.size,
          channels: 3,
          background: b.color,
        },
      })
        .png()
        .toBuffer(),
      left: b.left,
      top: b.top,
    })),
  );
  return sharp({
    create: { width: 64, height: 64, channels: 3, background },
  })
    .composite(tiles)
    .png()
    .toBuffer();
}

describe("setPaletteFromIcon", () => {
  test("a white icon with a black mark and a red mark gives white, black and red", async () => {
    const png = await icon({
      background: "#FFFFFF",
      blocks: [
        { color: "#000000", left: 4, top: 4, size: 20 },
        { color: "#FF0000", left: 36, top: 36, size: 20 },
      ],
    });

    expect(await setPaletteFromIcon(png)).toEqual({
      background: "#FFFFFF",
      ink: "#000000",
      accent: "#FF0000",
    });
  });

  test("the background is the color covering most of the icon, not the first pixel", async () => {
    const png = await icon({
      background: "#1E3A8A",
      blocks: [{ color: "#FFFFFF", left: 0, top: 0, size: 24 }],
    });

    expect((await setPaletteFromIcon(png)).background).toBe("#1E3A8A");
  });

  test("on a dark background the ink is a light color, since a darker one would not read", async () => {
    const png = await icon({
      background: "#101010",
      blocks: [
        { color: "#202020", left: 4, top: 4, size: 16 },
        { color: "#F5F5F5", left: 36, top: 36, size: 20 },
      ],
    });

    expect((await setPaletteFromIcon(png)).ink).toBe("#F5F5F5");
  });

  test("the ink is the darkest color that reads on the background", async () => {
    const png = await icon({
      background: "#FFFFFF",
      blocks: [
        { color: "#555555", left: 4, top: 4, size: 16 },
        { color: "#111111", left: 36, top: 36, size: 16 },
        { color: "#DDDDDD", left: 4, top: 36, size: 16 },
      ],
    });

    expect((await setPaletteFromIcon(png)).ink).toBe("#111111");
  });

  test("an icon with no saturated color gets the fixed accent", async () => {
    const png = await icon({
      background: "#FFFFFF",
      blocks: [{ color: "#000000", left: 4, top: 4, size: 24 }],
    });

    expect((await setPaletteFromIcon(png)).accent).toBe(FALLBACK_ACCENT);
  });

  test("the accent is the most saturated color, and never the background itself", async () => {
    const png = await icon({
      background: "#00C2FF",
      blocks: [
        { color: "#000000", left: 4, top: 4, size: 16 },
        { color: "#C08080", left: 36, top: 4, size: 16 },
        { color: "#3BA55C", left: 4, top: 36, size: 16 },
        { color: "#E11D48", left: 36, top: 36, size: 16 },
      ],
    });

    expect(await setPaletteFromIcon(png)).toEqual({
      background: "#00C2FF",
      ink: "#000000",
      accent: "#E11D48",
    });
  });

  test("a one-color icon falls back to black or white ink, whichever reads, and the fixed accent", async () => {
    const dark = await icon({ background: "#0B0B2B" });
    const light = await icon({ background: "#FDE68A" });

    expect(await setPaletteFromIcon(dark)).toEqual({
      background: "#0B0B2B",
      ink: "#FFFFFF",
      accent: FALLBACK_ACCENT,
    });
    expect((await setPaletteFromIcon(light)).ink).toBe("#000000");
  });

  test("a bytes buffer that is not an image is refused", async () => {
    await expect(
      setPaletteFromIcon(Buffer.from("not an image")),
    ).rejects.toThrow();
  });
});
