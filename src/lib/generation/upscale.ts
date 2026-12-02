import sharp from "sharp";

export async function upscaleShot({
  b64,
  width,
  height,
}: {
  b64: string;
  width: number;
  height: number;
}): Promise<Buffer> {
  const input = Buffer.from(b64, "base64");
  return sharp(input)
    .resize(width, height, {
      fit: "cover",
      position: "centre",
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export const ICON_SAMPLE_EDGE = 32;

export async function sampleIconPixels(icon: Buffer): Promise<Uint8Array> {
  const data = await sharp(icon)
    .resize(ICON_SAMPLE_EDGE, ICON_SAMPLE_EDGE, {
      fit: "cover",
      kernel: "nearest",
    })
    .ensureAlpha()
    .raw()
    .toBuffer();
  return new Uint8Array(data);
}
