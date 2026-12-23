import "server-only";
import type { Logger } from "pino";
import { generateImage } from "@/lib/openrouter";
import type { Brief } from "./brief";
import { DEVICES } from "./devices";
import { setPaletteFromIcon } from "./palette";
import {
  buildBrandHeroPrompt,
  buildPrompt,
  buildSplitPrompt,
  type SetPalette,
} from "./prompts";
import { SHOT_ROLES, type ShotRole } from "./shot-roles";
import { upscaleHalves, upscaleShot } from "@/lib/generation/upscale";

export type SetOutcome =
  | { kind: "ok"; shots: string[] }
  | { kind: "failed"; failed: number; total: number };

type SetImage = "brand_hero" | "split" | ShotRole;

const SPLIT_ASPECT_RATIO = "11:12";

function activeRoles(): readonly ShotRole[] {
  const devHeroOnly =
    process.env.NODE_ENV === "development" &&
    process.env.DEV_FULL_SET !== "true";
  return devHeroOnly ? ["hero_feature"] : SHOT_ROLES;
}

const REF_INDEX: Record<ShotRole, 0 | 1 | 2> = {
  hero_feature: 0,
  differentiator: 1,
  another_feature: 2,
};

type Job = {
  image: SetImage;
  prompt: string;
  referenceImages: string[];
  aspectRatio: string;
  finish: (b64: string) => Promise<Buffer[]>;
};

async function runJob({
  job,
  log,
}: {
  job: Job;
  log: Logger;
}): Promise<string[]> {
  const { image, prompt, referenceImages, aspectRatio, finish } = job;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const b64 = await generateImage({
        prompt,
        referenceImages,
        aspectRatio,
        imageSize: "1K",
      });
      const pngs = await finish(b64);
      return pngs.map(
        (png) => `data:image/png;base64,${png.toString("base64")}`,
      );
    } catch (err) {
      lastError = err;
      log.warn({ err, image, attempt }, "image attempt failed");
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
      }
    }
  }
  log.error({ err: lastError, image }, "image exhausted retries");
  throw lastError;
}

function dataUrlOf({ type, bytes }: { type: string; bytes: Buffer }): string {
  return `data:${type};base64,${bytes.toString("base64")}`;
}

async function fileDataUrl(file: File): Promise<string> {
  return dataUrlOf({
    type: file.type,
    bytes: Buffer.from(await file.arrayBuffer()),
  });
}

export async function generateSet({
  brief,
  log,
}: {
  brief: Brief;
  log: Logger;
}): Promise<SetOutcome> {
  const [shot0, shot1, shot2] = brief.referenceScreenshots;
  const referenceScreenshots = await Promise.all([
    fileDataUrl(shot0),
    fileDataUrl(shot1),
    fileDataUrl(shot2),
  ]);
  const iconBytes = Buffer.from(await brief.appIcon.arrayBuffer());
  const appIcon = dataUrlOf({ type: brief.appIcon.type, bytes: iconBytes });

  const palette = await setPaletteFromIcon(iconBytes).catch(
    (err: unknown): SetPalette | undefined => {
      log.warn({ err }, "set palette could not be read; Set runs without it");
      return undefined;
    },
  );

  const { width, height, aspectRatio } = DEVICES[brief.device];
  const single = {
    aspectRatio: aspectRatio.join(":"),
    finish: async (b64: string) => [await upscaleShot({ b64, width, height })],
  };
  const shotJobs = activeRoles().map((role) => ({
    ...single,
    image: role,
    prompt: buildPrompt({ brief, role, palette }),
    referenceImages: [referenceScreenshots[REF_INDEX[role]]],
  }));
  const jobs: Job[] =
    brief.template === "split"
      ? [
          {
            image: "split",
            prompt: buildSplitPrompt({ brief, palette }),
            referenceImages: [appIcon, referenceScreenshots[0]],
            aspectRatio: SPLIT_ASPECT_RATIO,
            finish: (b64) => upscaleHalves({ b64, width, height }),
          },
          ...shotJobs.filter((job) => job.image !== "hero_feature"),
        ]
      : [
          {
            ...single,
            image: "brand_hero",
            prompt: buildBrandHeroPrompt({ brief, palette }),
            referenceImages: [appIcon],
          },
          ...shotJobs,
        ];

  const results = await Promise.allSettled(
    jobs.map((job) => runJob({ job, log })),
  );

  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length > 0) {
    return { kind: "failed", failed: failed.length, total: jobs.length };
  }
  return {
    kind: "ok",
    shots: results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
  };
}
