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

export async function upscaleHalves({
  b64,
  width,
  height,
}: {
  b64: string;
  width: number;
  height: number;
}): Promise<[left: Buffer, right: Buffer]> {
  const wide = sharp(Buffer.from(b64, "base64"));
  const source = await wide.metadata();
  const half = Math.floor(source.width / 2);
  const cut = (left: number) =>
    wide
      .clone()
      .extract({ left, top: 0, width: half, height: source.height })
      .resize(width, height, { fit: "cover", position: "centre" })
      .png({ compressionLevel: 9 })
      .toBuffer();
  return [await cut(0), await cut(source.width - half)];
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
