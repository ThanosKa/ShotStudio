import type { NextRequest } from "next/server";
import { decodeBrief } from "@/lib/generation/brief";
import { runGeneration } from "@/lib/generation/lifecycle";
import { jsonError } from "@/lib/http";
import { generationRateLimit } from "@/lib/ratelimit";
import { withAuthenticatedUser } from "@/lib/route-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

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

      const decoded = decodeBrief(formData);
      if (!decoded.ok) {
        return jsonError({ status: 400, error: decoded.message });
      }

      const startedAt = Date.now();
      const outcome = await runGeneration({ userId, brief: decoded.brief });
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
