import { env } from "cloudflare:workers";
import { logger } from "@/lib/logger";

// oxlint-disable-next-line local/no-comments -- Cloudflare Images error code
// Cloudflare Images error 9422 means the usage limit is reached: https://developers.cloudflare.com/images/reference/troubleshooting/
const MONTHLY_LIMIT_CODE = /\b9422\b/;

export async function upscaleShot({
  b64,
  width,
  height,
}: {
  b64: string;
  width: number;
  height: number;
}): Promise<Buffer> {
  const input = new Response(Buffer.from(b64, "base64")).body;
  if (!input) throw new Error("Image to upscale is empty");

  try {
    const result = await env.IMAGES.input(input)
      .transform({
        width,
        height,
        fit: "cover",
      })
      .output({ format: "image/png" });
    return Buffer.from(await result.response().arrayBuffer());
  } catch (err) {
    if (MONTHLY_LIMIT_CODE.test(String(err))) {
      logger.error(
        { err },
        "cloudflare images monthly transformation limit reached",
      );
    }
    throw err;
  }
}

export const ICON_SAMPLE_EDGE = 32;

export async function sampleIconPixels(icon: Buffer): Promise<Uint8Array> {
  const input = new Response(new Uint8Array(icon)).body;
  if (!input) throw new Error("App icon is empty");
  const result = await env.IMAGES.input(input)
    .transform({
      width: ICON_SAMPLE_EDGE,
      height: ICON_SAMPLE_EDGE,
      fit: "cover",
    })
    .output({ format: "rgba" });
  const pixels = new Uint8Array(await result.response().arrayBuffer());
  if (pixels.length !== ICON_SAMPLE_EDGE * ICON_SAMPLE_EDGE * 4) {
    throw new Error(`App icon sample has ${pixels.length} bytes, not RGBA`);
  }
  return pixels;
}
