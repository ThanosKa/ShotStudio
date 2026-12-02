import type { NextRequest } from "next/server";
import { z } from "zod";
import { DEFAULT_DEVICE, DEVICE_IDS } from "@/lib/generation/devices";
import { runGeneration } from "@/lib/generation/lifecycle";
import { DEFAULT_LANGUAGE, LANGUAGE_IDS } from "@/lib/generation/languages";
import { STYLE_PRESET_IDS } from "@/lib/generation/presets";
import { jsonError } from "@/lib/http";
import { generationRateLimit } from "@/lib/ratelimit";
import { withAuthenticatedUser } from "@/lib/route-auth";
import { audienceSchema, pitchSchema } from "@/lib/validation/pitch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Body = z.object({
  appName: z.string().trim().min(1).max(60),
  pitch: pitchSchema,
  audience: audienceSchema,
  category: z.string().min(1),
  stylePreset: z.enum(STYLE_PRESET_IDS),
  language: z
    .enum(LANGUAGE_IDS, "Choose a supported language.")
    .default(DEFAULT_LANGUAGE),
  device: z.enum(DEVICE_IDS, "Choose iPhone or iPad.").default(DEFAULT_DEVICE),
});

export async function POST(req: NextRequest) {
  return withAuthenticatedUser({
    action: "generations.create",
    rateLimit: generationRateLimit,
    handler: async ({ userId, log }) => {
      let formData: FormData;
      try {
        formData = await req.formData();
      } catch {
        return jsonError({
          status: 400,
          error: "Expected multipart/form-data",
        });
      }

      const audienceRaw = formData.get("audience");
      const parsed = Body.safeParse({
        appName: formData.get("appName"),
        pitch: formData.get("pitch"),
        audience: typeof audienceRaw === "string" ? audienceRaw : undefined,
        category: formData.get("category"),
        stylePreset: formData.get("stylePreset"),
        language: formData.get("language") ?? undefined,
        device: formData.get("device") ?? undefined,
      });
      if (!parsed.success) {
        return jsonError({
          status: 400,
          error: parsed.error.issues[0]?.message ?? "Invalid request body",
        });
      }
      const input = parsed.data;

      const [shot0, shot1, shot2] = [0, 1, 2].map((i) =>
        formData.get(`screenshot_${i}`),
      );
      if (!(shot0 instanceof File)) {
        return jsonError({ status: 400, error: "Missing screenshot_0" });
      }
      if (!(shot1 instanceof File)) {
        return jsonError({ status: 400, error: "Missing screenshot_1" });
      }
      if (!(shot2 instanceof File)) {
        return jsonError({ status: 400, error: "Missing screenshot_2" });
      }
      const appIcon = formData.get("app_icon");
      if (!(appIcon instanceof File)) {
        return jsonError({
          status: 400,
          error: "Please upload your app icon.",
        });
      }

      const startedAt = Date.now();
      const outcome = await runGeneration({
        userId,
        appName: input.appName,
        pitch: input.pitch,
        audience: input.audience,
        category: input.category,
        stylePreset: input.stylePreset,
        language: input.language,
        device: input.device,
        screenshots: [shot0, shot1, shot2],
        appIcon,
      });
      const durationMs = Date.now() - startedAt;

      switch (outcome.kind) {
        case "ok":
          log.info(
            { generationId: outcome.generationId, durationMs },
            "generation complete",
          );
          return Response.json({
            generationId: outcome.generationId,
            imageUrls: outcome.imageUrls,
          });
        case "invalid_input":
          return jsonError({ status: 400, error: outcome.message });
        case "insufficient_credits":
          return jsonError({
            status: 402,
            error:
              "You don't have enough credits. Please buy a pack to continue.",
          });
        case "user_not_ready":
          log.warn("user not ready at debit");
          return jsonError({
            status: 409,
            error:
              "We're setting up your account. Please try again in a few seconds.",
          });
        case "failed_and_refunded":
          log.error(
            { reason: outcome.reason, durationMs },
            "generation failed",
          );
          return jsonError({
            status: 502,
            error:
              "Couldn't generate your screenshots. Your credit was refunded — please try again.",
          });
      }
    },
  });
}
