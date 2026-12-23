import { beforeEach, describe, expect, test, vi } from "vitest";
import { logger } from "@/lib/logger";
import { sampleIconPixels, upscaleHalves, upscaleShot } from "./upscale.worker";

const calls = vi.hoisted(() => ({
  input: [] as Uint8Array[],
  transform: [] as unknown[],
  output: [] as unknown[],
  failWith: null as Error | null,
  respondWith: new Uint8Array([1, 2, 3]),
}));

vi.mock("cloudflare:workers", () => ({
  env: {
    IMAGES: {
      async info() {
        return {
          format: "image/png",
          fileSize: 3,
          width: 1408,
          height: 1536,
        };
      },
      input(stream: ReadableStream<Uint8Array>) {
        const chain = {
          transform(options: unknown) {
            calls.transform.push(options);
            return chain;
          },
          async output(options: unknown) {
            if (calls.failWith) throw calls.failWith;
            calls.output.push(options);
            calls.input.push(
              new Uint8Array(await new Response(stream).arrayBuffer()),
            );
            return { response: () => new Response(calls.respondWith) };
          },
        };
        return chain;
      },
    },
  },
}));

describe("upscaleShot (Worker runtime)", () => {
  beforeEach(() => {
    calls.input.length = 0;
    calls.transform.length = 0;
    calls.output.length = 0;
    calls.failWith = null;
    calls.respondWith = new Uint8Array([1, 2, 3]);
  });

  test("logs an error naming the monthly Images limit when the binding answers 9422", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    calls.failWith = new Error(
      "IMAGES_TRANSFORM_ERROR 9422: Exceeded monthly transformations",
    );

    await expect(
      upscaleShot({
        b64: Buffer.from([1]).toString("base64"),
        width: 1290,
        height: 2796,
      }),
    ).rejects.toThrow("9422");

    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({ err: calls.failWith }),
      "cloudflare images monthly transformation limit reached",
    );
    error.mockRestore();
  });

  test("asks the Images binding for a 1290x2796 PNG, enlarged if needed and centre-cropped", async () => {
    const png = await upscaleShot({
      b64: Buffer.from([9, 8, 7]).toString("base64"),
      width: 1290,
      height: 2796,
    });

    expect(calls.input).toEqual([new Uint8Array([9, 8, 7])]);
    expect(calls.transform).toEqual([
      { width: 1290, height: 2796, fit: "cover" },
    ]);
    expect(calls.output).toEqual([{ format: "image/png" }]);
    expect([...png]).toEqual([1, 2, 3]);
  });

  test("asks the Images binding for a 2064x2752 PNG for an iPad Shot", async () => {
    await upscaleShot({
      b64: Buffer.from([9, 8, 7]).toString("base64"),
      width: 2064,
      height: 2752,
    });

    expect(calls.transform).toEqual([
      { width: 2064, height: 2752, fit: "cover" },
    ]);
    expect(calls.output).toEqual([{ format: "image/png" }]);
  });
});

describe("upscaleHalves (Worker runtime)", () => {
  beforeEach(() => {
    calls.input.length = 0;
    calls.transform.length = 0;
    calls.output.length = 0;
    calls.failWith = null;
  });

  test("trims the other half away before enlarging each one", async () => {
    const halves = await upscaleHalves({
      b64: Buffer.from([9, 8, 7]).toString("base64"),
      width: 1290,
      height: 2796,
    });

    const size = { width: 1290, height: 2796, fit: "cover" };
    expect(halves).toHaveLength(2);
    expect(calls.input).toEqual([
      new Uint8Array([9, 8, 7]),
      new Uint8Array([9, 8, 7]),
    ]);
    expect(calls.transform).toEqual([
      { trim: { right: 704 }, ...size },
      { trim: { left: 704 }, ...size },
    ]);
  });
});

describe("sampleIconPixels (Worker runtime)", () => {
  beforeEach(() => {
    calls.input.length = 0;
    calls.transform.length = 0;
    calls.output.length = 0;
    calls.failWith = null;
  });

  test("asks the Images binding for the icon as 32x32 raw RGBA pixels", async () => {
    const pixels = new Uint8Array(32 * 32 * 4).fill(7);
    calls.respondWith = pixels;

    const sample = await sampleIconPixels(Buffer.from([4, 5, 6]));

    expect(calls.input).toEqual([new Uint8Array([4, 5, 6])]);
    expect(calls.transform).toEqual([{ width: 32, height: 32, fit: "cover" }]);
    expect(calls.output).toEqual([{ format: "rgba" }]);
    expect(sample).toEqual(pixels);
  });

  test("refuses an answer that is not 32x32 RGBA pixels", async () => {
    calls.respondWith = new Uint8Array([1, 2, 3]);

    await expect(sampleIconPixels(Buffer.from([4]))).rejects.toThrow();
  });
});
