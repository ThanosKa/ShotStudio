import sharp from "sharp";

export async function upscaleToAppStore({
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
