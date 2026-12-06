import "server-only";
import type { Logger } from "pino";
import { generateImage } from "@/lib/openrouter";
import type { Brief } from "./brief";
import { DEVICES, type DeviceId } from "./devices";
import { setPaletteFromIcon } from "./palette";
import {
  buildBrandHeroPrompt,
  buildPrompt,
  type SetPalette,
  type ShotRole,
} from "./prompts";
import { upscaleShot } from "@/lib/generation/upscale";

export type SetOutcome =
  | { kind: "ok"; shots: string[] }
  | { kind: "failed"; failed: number; total: number };

type SetImage = "brand_hero" | ShotRole;

const ROLES: ShotRole[] = ["hero_feature", "differentiator", "another_feature"];

export const SET_SIZE = ROLES.length + 1;

function activeRoles(): ShotRole[] {
  const devHeroOnly =
    process.env.NODE_ENV === "development" &&
    process.env.DEV_FULL_SET !== "true";
  return devHeroOnly ? ["hero_feature"] : ROLES;
}

const REF_INDEX: Record<ShotRole, 0 | 1 | 2> = {
  hero_feature: 0,
  differentiator: 1,
  another_feature: 2,
};

async function runImage({
  image,
  prompt,
  referenceImage,
  device,
  log,
}: {
  image: SetImage;
  prompt: string;
  referenceImage: string;
  device: DeviceId;
  log: Logger;
}): Promise<string> {
  const size = DEVICES[device];
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const b64 = await generateImage({
        prompt,
        referenceImages: [referenceImage],
        aspectRatio: size.aspectRatio.join(":"),
        imageSize: "1K",
      });
      const png = await upscaleShot({
        b64,
        width: size.width,
        height: size.height,
      });
      return `data:image/png;base64,${png.toString("base64")}`;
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
  const roles = activeRoles();
  const total = roles.length + 1;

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

  const results = await Promise.allSettled([
    runImage({
      image: "brand_hero",
      prompt: buildBrandHeroPrompt({ brief, palette }),
      referenceImage: appIcon,
      device: brief.device,
      log,
    }),
    ...roles.map((role) =>
      runImage({
        image: role,
        prompt: buildPrompt({ brief, role, palette }),
        referenceImage: referenceScreenshots[REF_INDEX[role]],
        device: brief.device,
        log,
      }),
    ),
  ]);

  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length > 0) {
    return { kind: "failed", failed: failed.length, total };
  }
  return {
    kind: "ok",
    shots: results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
  };
}
