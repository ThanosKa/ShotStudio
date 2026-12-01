import "server-only";
import type { Logger } from "pino";
import { generateImage } from "@/lib/openrouter";
import { DEVICES, type DeviceId } from "./devices";
import type { LanguageId } from "./languages";
import { STYLE_PRESETS, type StylePresetId } from "./presets";
import { buildPrompt, type ShotRole } from "./prompts";
import { upscaleToAppStore } from "@/lib/generation/upscale";

export type Brief = {
  appName: string;
  pitch: string;
  audience?: string;
  category: string;
  stylePreset: StylePresetId;
  language: LanguageId;
  device: DeviceId;
  referenceScreenshots: readonly [string, string, string];
};

export type SetOutcome =
  | { kind: "ok"; shots: string[] }
  | { kind: "failed"; failed: number; total: number };

const ROLES: ShotRole[] = ["hero_feature", "differentiator", "another_feature"];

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

async function runShot({
  role,
  ctx,
  log,
}: {
  role: ShotRole;
  ctx: {
    appName: string;
    pitch: string;
    audience?: string;
    category: string;
    stylePreset: StylePresetId;
    language: LanguageId;
    device: DeviceId;
    screenshotDataUrls: readonly [string, string, string];
  };
  log: Logger;
}): Promise<string> {
  const preset = STYLE_PRESETS[ctx.stylePreset];
  const prompt = buildPrompt({
    appName: ctx.appName,
    pitch: ctx.pitch,
    audience: ctx.audience,
    category: ctx.category,
    role,
    preset,
    language: ctx.language,
    device: ctx.device,
  });
  const device = DEVICES[ctx.device];
  const idx = REF_INDEX[role];
  const referenceImages = [ctx.screenshotDataUrls[idx]];

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const b64 = await generateImage({
        prompt,
        referenceImages,
        aspectRatio: device.aspectRatio,
        imageSize: "1K",
      });
      const png = await upscaleToAppStore({
        b64,
        width: device.width,
        height: device.height,
      });
      return `data:image/png;base64,${png.toString("base64")}`;
    } catch (err) {
      lastError = err;
      log.warn({ err, role, attempt }, "shot attempt failed");
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
      }
    }
  }
  log.error({ err: lastError, role }, "shot exhausted retries");
  throw lastError;
}

export async function generateSet({
  brief,
  log,
}: {
  brief: Brief;
  log: Logger;
}): Promise<SetOutcome> {
  const roles = activeRoles();
  const results = await Promise.allSettled(
    roles.map((role) =>
      runShot({
        role,
        ctx: {
          appName: brief.appName,
          pitch: brief.pitch,
          audience: brief.audience,
          category: brief.category,
          stylePreset: brief.stylePreset,
          language: brief.language,
          device: brief.device,
          screenshotDataUrls: brief.referenceScreenshots,
        },
        log,
      }),
    ),
  );

  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length > 0) {
    return {
      kind: "failed",
      failed: failed.length,
      total: roles.length,
    };
  }
  return {
    kind: "ok",
    shots: results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
  };
}
