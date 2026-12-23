import { setTimeout as realSleep } from "node:timers/promises";
import pino from "pino";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { generateImage } from "@/lib/openrouter";
import type { Brief } from "./brief";
import { generateSet } from "./shot-set";

const log = pino({ level: "silent" });

async function navyIconPng(): Promise<Buffer> {
  const mark = await sharp({
    create: { width: 24, height: 24, channels: 3, background: "#FFFFFF" },
  })
    .png()
    .toBuffer();
  const png = await sharp({
    create: { width: 64, height: 64, channels: 3, background: "#1E3A8A" },
  })
    .composite([{ input: mark, left: 4, top: 4 }])
    .png()
    .toBuffer();
  return png;
}

const ICON_PNG = await navyIconPng();
const APP_ICON = `data:image/png;base64,${ICON_PNG.toString("base64")}`;

function ref(i: number): string {
  return `data:image/jpeg;base64,${Buffer.from(`ref-${i}`).toString("base64")}`;
}

function refFile(i: number): File {
  return new File([`ref-${i}`], `ref-${i}.jpg`, { type: "image/jpeg" });
}

const brief: Brief = {
  appName: "Acme",
  pitch: "Track calories from a meal photo.",
  category: "productivity",
  stylePreset: "friendly",
  language: "en",
  device: "iphone",
  template: "classic",
  referenceScreenshots: [refFile(0), refFile(1), refFile(2)],
  appIcon: new File([new Uint8Array(ICON_PNG)], "icon.png", {
    type: "image/png",
  }),
};

const PURPOSES = ["the hook", "the journey", "the closer"] as const;

type Call = { prompt: string; referenceImages: string[] };

function calls(): Call[] {
  return vi.mocked(generateImage).mock.calls.map(([args]) => args as Call);
}

function callsFor(ref: string): Call[] {
  return calls().filter((c) => c.referenceImages[0] === ref);
}

async function solidPng(background = "white"): Promise<string> {
  const png = await sharp({
    create: { width: 4, height: 4, channels: 3, background },
  })
    .png()
    .toBuffer();
  return png.toString("base64");
}

async function settle<T>(pending: Promise<T>): Promise<T> {
  let done = false;
  void pending.finally(() => {
    done = true;
  });
  while (!done) {
    await vi.runAllTimersAsync();
    await realSleep(5);
  }
  return pending;
}

function run(
  overrides: Partial<Brief> = {},
): Promise<Awaited<ReturnType<typeof generateSet>>> {
  return settle(generateSet({ brief: { ...brief, ...overrides }, log }));
}

async function untilAsked(ref: string): Promise<void> {
  for (let i = 0; i < 400 && callsFor(ref).length === 0; i++) {
    await realSleep(10);
  }
}

describe("generateSet", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(generateImage).mockReset();
    vi.mocked(generateImage).mockImplementation(async () => solidPng());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  test("ok returns four 1290x2796 PNG data URLs: the Brand Hero, then the three Shots", async () => {
    const outcome = await run();

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    expect(outcome.shots).toHaveLength(4);
    for (const url of outcome.shots) {
      expect(url.startsWith("data:image/png;base64,")).toBe(true);
      const png = Buffer.from(
        url.replace(/^data:image\/png;base64,/, ""),
        "base64",
      );
      const meta = await sharp(png).metadata();
      expect(meta.format).toBe("png");
      expect([meta.width, meta.height]).toEqual([1290, 2796]);
    }
  });

  test("keeps the Brand Hero first and Shot Role order even when the images finish out of order", async () => {
    const byReference = new Map([
      [APP_ICON, { colour: "yellow", delay: 400 }],
      [ref(0), { colour: "red", delay: 300 }],
      [ref(1), { colour: "lime", delay: 200 }],
      [ref(2), { colour: "blue", delay: 100 }],
    ]);
    vi.mocked(generateImage).mockImplementation(async ({ referenceImages }) => {
      const pick = byReference.get(referenceImages?.[0] ?? "");
      if (!pick) throw new Error("unknown reference");
      await new Promise((r) => setTimeout(r, pick.delay));
      return solidPng(pick.colour);
    });

    const outcome = await run();

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    const centres = await Promise.all(
      outcome.shots.map(async (url) => {
        const { data } = await sharp(
          Buffer.from(url.replace(/^data:image\/png;base64,/, ""), "base64"),
        )
          .extract({ left: 645, top: 1398, width: 1, height: 1 })
          .raw()
          .toBuffer({ resolveWithObject: true });
        return [...data];
      }),
    );
    expect(centres).toEqual([
      [255, 255, 0],
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
    ]);
  });

  test("sends each Shot Role its own Reference Screenshot", async () => {
    await run();

    expect(calls()).toHaveLength(4);
    PURPOSES.forEach((purpose, i) => {
      const matching = callsFor(ref(i));
      expect(matching).toHaveLength(1);
      expect(matching[0]?.referenceImages).toEqual([ref(i)]);
      expect(matching[0]?.prompt).toContain(purpose);
    });
    expect(callsFor(ref(0))[0]?.prompt).toContain("hero_feature");
    expect(callsFor(ref(1))[0]?.prompt).toContain("differentiator");
    expect(callsFor(ref(2))[0]?.prompt).toContain("another_feature");
  });

  test("a failed first attempt and a good second attempt give ok, with two calls for that Shot Role", async () => {
    let failedOnce = false;
    vi.mocked(generateImage).mockImplementation(async ({ referenceImages }) => {
      if (referenceImages![0] === ref(1) && !failedOnce) {
        failedOnce = true;
        throw new Error("boom");
      }
      return await solidPng();
    });

    const outcome = await run();

    expect(outcome.kind).toBe("ok");
    expect(callsFor(ref(1))).toHaveLength(2);
    expect(callsFor(ref(0))).toHaveLength(1);
    expect(callsFor(ref(2))).toHaveLength(1);
  });

  test("a Shot Role that fails twice gives failed 1 of 4 and does not throw", async () => {
    vi.mocked(generateImage).mockImplementation(async ({ referenceImages }) => {
      if (referenceImages![0] === ref(2)) throw new Error("down");
      return solidPng();
    });

    const outcome = await run();

    expect(outcome).toEqual({ kind: "failed", failed: 1, total: 4 });
    expect(callsFor(ref(2))).toHaveLength(2);
  });
  test("a Shot Role whose two attempts both fail settles after the single wait between them", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    vi.mocked(generateImage).mockImplementation(async ({ referenceImages }) => {
      if (referenceImages![0] === ref(2)) throw new Error("down");
      return solidPng();
    });
    let settled: Awaited<ReturnType<typeof generateSet>> | undefined;
    void generateSet({ brief, log }).then((o) => {
      settled = o;
    });

    await untilAsked(ref(2));
    await vi.advanceTimersByTimeAsync(1000);
    for (let i = 0; i < 100 && !settled; i++) await realSleep(50);

    expect(settled).toEqual({ kind: "failed", failed: 1, total: 4 });
    expect(vi.getTimerCount()).toBe(0);
  });

  test.each([
    [0, 500],
    [0.999, 999.5],
  ])(
    "the wait between the first and second attempt is between 0.5 and 1 s (random %s)",
    async (random, waitMs) => {
      vi.spyOn(Math, "random").mockReturnValue(random);
      vi.mocked(generateImage).mockImplementation(
        async ({ referenceImages }) => {
          if (referenceImages![0] === ref(1)) throw new Error("down");
          return solidPng();
        },
      );
      void generateSet({ brief, log });

      await untilAsked(ref(1));
      await vi.advanceTimersByTimeAsync(Math.floor(waitMs) - 1);
      expect(callsFor(ref(1))).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(2);
      expect(callsFor(ref(1))).toHaveLength(2);
    },
  );

  test("the Brand Hero gets the App Icon as its only reference, the Brand Hero prompt and the Device's aspect ratio", async () => {
    await run();

    const hero = callsFor(APP_ICON);
    expect(hero).toHaveLength(1);
    expect(hero[0]?.referenceImages).toEqual([APP_ICON]);
    expect(hero[0]?.prompt).toContain("brand hero");
    expect(hero[0]?.prompt).not.toMatch(/iPhone|iPad/);
    const heroCall = vi
      .mocked(generateImage)
      .mock.calls.find(([args]) => args.referenceImages?.[0] === APP_ICON);
    expect(heroCall?.[0].aspectRatio).toBe("9:16");
  });

  test("every prompt of the Set carries the same Set Palette, taken from the App Icon", async () => {
    await run();

    expect(calls()).toHaveLength(4);
    for (const call of calls()) {
      expect(call.prompt).toContain(
        "from #1E3A8A at the top to a slightly deeper shade of #1E3A8A",
      );
      expect(call.prompt).toContain("Tagline text in #FFFFFF");
    }
  });

  test("a Brand Hero that fails twice fails the Set like a Shot", async () => {
    vi.mocked(generateImage).mockImplementation(async ({ referenceImages }) => {
      if (referenceImages![0] === APP_ICON) throw new Error("down");
      return solidPng();
    });

    const outcome = await run();

    expect(outcome).toEqual({ kind: "failed", failed: 1, total: 4 });
    expect(callsFor(APP_ICON)).toHaveLength(2);
  });

  test("an App Icon whose colors cannot be read still makes the Set, without a Set Palette", async () => {
    const outcome = await settle(
      generateSet({
        brief: {
          ...brief,
          appIcon: new File(["not an image"], "icon.png", {
            type: "image/png",
          }),
        },
        log,
      }),
    );

    expect(outcome.kind).toBe("ok");
    expect(calls()).toHaveLength(4);
    for (const call of calls()) {
      expect(call.prompt).not.toContain("identical on every image of this Set");
    }
  });

  describe("which Shot Roles run", () => {
    test("in development with DEV_FULL_SET on, all four run", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("DEV_FULL_SET", "true");

      const outcome = await run();

      expect(outcome.kind === "ok" && outcome.shots).toHaveLength(4);
      expect(calls()).toHaveLength(4);
    });

    test("in development without DEV_FULL_SET, only the Brand Hero and hero_feature run", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("DEV_FULL_SET", "");

      const outcome = await run();

      expect(outcome.kind === "ok" && outcome.shots).toHaveLength(2);
      expect(calls()).toHaveLength(2);
      expect(callsFor(APP_ICON)).toHaveLength(1);
      expect(callsFor(ref(0))[0]?.prompt).toContain("hero_feature");
    });

    test.each(["true", "false", ""])(
      "in production, DEV_FULL_SET=%j changes nothing: all four run",
      async (flag) => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("DEV_FULL_SET", flag);

        const outcome = await run();

        expect(outcome.kind === "ok" && outcome.shots).toHaveLength(4);
      },
    );
  });

  describe("Split iPhone", () => {
    test("makes four images from three requests, the wide one first", async () => {
      const outcome = await run({ template: "split" });

      expect(outcome.kind === "ok" && outcome.shots).toHaveLength(4);
      expect(calls()).toHaveLength(3);
      expect(vi.mocked(generateImage).mock.calls[0]?.[0]).toMatchObject({
        referenceImages: [APP_ICON, ref(0)],
        aspectRatio: "11:12",
      });
      expect(callsFor(ref(0))).toHaveLength(0);
      expect(callsFor(ref(1))[0]?.prompt).toContain("differentiator");
      expect(callsFor(ref(2))[0]?.prompt).toContain("another_feature");
    });

    test("fails the Set when the wide image fails twice", async () => {
      vi.mocked(generateImage).mockImplementation(
        async ({ referenceImages }) => {
          if (referenceImages?.length === 2) throw new Error("boom");
          return solidPng();
        },
      );

      expect(await run({ template: "split" })).toEqual({
        kind: "failed",
        failed: 1,
        total: 3,
      });
    });

    test("in development only the wide image runs", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("DEV_FULL_SET", "");

      const outcome = await run({ template: "split" });

      expect(outcome.kind === "ok" && outcome.shots).toHaveLength(2);
      expect(calls()).toHaveLength(1);
    });
  });
});
