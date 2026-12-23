import sharp from "sharp";
import { describe, expect, test, vi } from "vitest";
import { db } from "@/lib/db";
import { ensureUser } from "@/lib/identity/user-sync";
import { users } from "@/lib/db/schema";
import { generateImage } from "@/lib/openrouter";
import { upscaleShot } from "@/lib/generation/upscale";
import { eq } from "drizzle-orm";
import { runGeneration } from "./lifecycle";

const ROLES = ["hero_feature", "differentiator", "another_feature"] as const;

function upload(fill: number, name: string): File {
  return new File([new Uint8Array(64).fill(fill)], name, { type: "image/png" });
}

function dataUrlOf(file: File, bytes: number): string {
  return `data:${file.type};base64,${Buffer.alloc(64, bytes).toString("base64")}`;
}

function solidPng(rgb: [number, number, number]): Promise<Buffer> {
  return sharp({
    create: {
      width: 1,
      height: 1,
      channels: 3,
      background: { r: rgb[0], g: rgb[1], b: rgb[2] },
    },
  })
    .png()
    .toBuffer();
}

describe("runGeneration reference screenshots", () => {
  test("each Shot Role sends only its own Reference Screenshot, and the Set is in role order", async () => {
    await ensureUser({ userId: "u_refs", email: "u_refs@test" });
    await db.update(users).set({ credits: 3 }).where(eq(users.id, "u_refs"));

    const screenshots: [File, File, File] = [
      upload(1, "first.png"),
      upload(2, "second.png"),
      upload(3, "third.png"),
    ];
    const sent = [
      dataUrlOf(screenshots[0], 1),
      dataUrlOf(screenshots[1], 2),
      dataUrlOf(screenshots[2], 3),
    ];

    const brandHero = await solidPng([255, 255, 0]);
    const generated = await Promise.all([
      solidPng([255, 0, 0]),
      solidPng([0, 255, 0]),
      solidPng([0, 0, 255]),
    ]);
    vi.mocked(generateImage).mockImplementation(async ({ prompt }) => {
      if (prompt.includes("brand hero")) return brandHero.toString("base64");
      const i = ROLES.findIndex((role) =>
        prompt.includes(`Shot role: ${role}`),
      );
      if (i === -1) throw new Error("prompt names no known Shot Role");
      const image = generated[i];
      if (!image) throw new Error(`no generated image for Shot Role ${i}`);
      return image.toString("base64");
    });

    const outcome = await runGeneration({
      userId: "u_refs",
      brief: {
        appName: "Acme",
        pitch: "Track calories from a meal photo, no manual logging.",
        category: "productivity",
        stylePreset: "friendly",
        language: "en",
        device: "iphone",
        template: "classic",
        referenceScreenshots: screenshots,
        appIcon: new File([new Uint8Array(brandHero)], "icon.png", {
          type: "image/png",
        }),
      },
    });

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;

    const calls = vi.mocked(generateImage).mock.calls.map(([args]) => args);
    expect(calls).toHaveLength(4);
    ROLES.forEach((role, i) => {
      const forRole = calls.filter((c) =>
        c.prompt.includes(`Shot role: ${role}`),
      );
      expect(forRole).toHaveLength(1);
      expect(forRole[0]?.referenceImages).toEqual([sent[i]]);
    });

    expect(outcome.imageUrls).toHaveLength(4);
    const expected = await Promise.all(
      [brandHero, ...generated].map(async (png) => {
        const out = await upscaleShot({
          b64: png.toString("base64"),
          width: 1290,
          height: 2796,
        });
        return `data:image/png;base64,${out.toString("base64")}`;
      }),
    );
    expect(outcome.imageUrls).toEqual(expected);
  });
});
