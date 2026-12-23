import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { upscaleHalves, upscaleShot } from "./upscale";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RED = { r: 255, g: 0, b: 0 };
const GREEN = { r: 0, g: 255, b: 0 };

async function sideBandedImageB64(): Promise<string> {
  const png = await sharp({
    create: { width: 1024, height: 1536, channels: 3, background: GREEN },
  })
    .composite(
      [0, 874].map((left) => ({
        input: {
          create: {
            width: 150,
            height: 1536,
            channels: 3 as const,
            background: RED,
          },
        },
        left,
        top: 0,
      })),
    )
    .png()
    .toBuffer();
  return png.toString("base64");
}

async function pixelAt(png: Buffer, left: number, top: number) {
  const { data } = await sharp(png)
    .extract({ left, top, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { r: data[0], g: data[1], b: data[2] };
}

describe("upscaleShot (Next runtime)", () => {
  test("turns an image of another shape into a 1290x2796 PNG, cropped from the centre", async () => {
    const png = await upscaleShot({
      b64: await sideBandedImageB64(),
      width: 1290,
      height: 2796,
    });

    expect([...png.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1290);
    expect(meta.height).toBe(2796);
    expect(await pixelAt(png, 0, 1398)).toEqual(GREEN);
    expect(await pixelAt(png, 1289, 1398)).toEqual(GREEN);
  });

  test("turns a 3:4 image into a 2064x2752 PNG for the 13-inch iPad slot", async () => {
    const b64 = (
      await sharp({
        create: { width: 1152, height: 1536, channels: 3, background: GREEN },
      })
        .png()
        .toBuffer()
    ).toString("base64");

    const png = await upscaleShot({ b64, width: 2064, height: 2752 });

    expect([...png.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(2064);
    expect(meta.height).toBe(2752);
  });
});

describe("upscaleHalves (Next runtime)", () => {
  test("cuts a wide image exactly down the middle into two 1290x2796 PNGs", async () => {
    const wide = await sharp({
      create: { width: 1408, height: 1536, channels: 3, background: RED },
    })
      .composite([
        {
          input: {
            create: {
              width: 704,
              height: 1536,
              channels: 3,
              background: GREEN,
            },
          },
          left: 704,
          top: 0,
        },
      ])
      .png()
      .toBuffer();

    const halves = await upscaleHalves({
      b64: wide.toString("base64"),
      width: 1290,
      height: 2796,
    });

    for (const [png, color] of [
      [halves[0], RED],
      [halves[1], GREEN],
    ] as const) {
      const meta = await sharp(png).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual([
        "png",
        1290,
        2796,
      ]);
      expect(await pixelAt(png, 0, 1398)).toEqual(color);
      expect(await pixelAt(png, 1289, 1398)).toEqual(color);
    }
  });
});
