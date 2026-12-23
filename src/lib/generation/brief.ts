import { z } from "zod";
import { DEFAULT_DEVICE, DEVICE_IDS } from "./devices";
import { DEFAULT_LANGUAGE, LANGUAGE_IDS } from "./languages";
import { CATEGORY_IDS, STYLE_PRESET_IDS } from "./presets";
import { DEFAULT_TEMPLATE, TEMPLATE_IDS, templateFits } from "./templates";

export const APP_NAME_MAX_CHARS = 60;
export const PITCH_MIN_CHARS = 10;
export const PITCH_MAX_CHARS = 200;
export const AUDIENCE_MAX_CHARS = 120;

const IMAGE_TYPES = ["image/png", "image/jpeg"];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export const BRIEF_MESSAGES = {
  appName: "Please enter an app name.",
  appNameTooLong: `Please shorten your app name to ${APP_NAME_MAX_CHARS} characters or fewer.`,
  pitchTooShort: `Pitch must be at least ${PITCH_MIN_CHARS} characters.`,
  pitchTooLong: `Pitch must be ${PITCH_MAX_CHARS} characters or fewer.`,
  audienceTooLong: `Audience must be ${AUDIENCE_MAX_CHARS} characters or fewer.`,
  category: "Please select a category.",
  stylePreset: "Please select a style preset.",
  language: "Choose a supported language.",
  device: "Choose iPhone, iPhone Duo or iPad.",
  template: "Choose the Classic or Split iPhone template.",
  templateDevice:
    "Split iPhone only works with iPhone. Choose Classic for this device.",
  screenshot: (index: number) => `Please upload screenshot ${index + 1}.`,
  screenshotType: "Screenshots must be JPEG or PNG.",
  screenshotTooLarge: "Screenshot too large after compression.",
  appIcon: "Please upload your app icon.",
  appIconType: "Please upload your app icon as a PNG or JPEG.",
  appIconTooLarge: "App icon too large after compression.",
} as const;

export function isBriefImageType(type: string): boolean {
  return IMAGE_TYPES.includes(type);
}

export const briefFieldsSchema = z.object({
  appName: z
    .string(BRIEF_MESSAGES.appName)
    .trim()
    .min(1, BRIEF_MESSAGES.appName)
    .max(APP_NAME_MAX_CHARS, BRIEF_MESSAGES.appNameTooLong),
  pitch: z
    .string(BRIEF_MESSAGES.pitchTooShort)
    .trim()
    .min(PITCH_MIN_CHARS, BRIEF_MESSAGES.pitchTooShort)
    .max(PITCH_MAX_CHARS, BRIEF_MESSAGES.pitchTooLong),
  audience: z
    .string()
    .trim()
    .max(AUDIENCE_MAX_CHARS, BRIEF_MESSAGES.audienceTooLong)
    .transform((v) => v || undefined)
    .optional(),
  category: z.enum(CATEGORY_IDS, BRIEF_MESSAGES.category),
  stylePreset: z.enum(STYLE_PRESET_IDS, BRIEF_MESSAGES.stylePreset),
  language: z
    .enum(LANGUAGE_IDS, BRIEF_MESSAGES.language)
    .default(DEFAULT_LANGUAGE),
  device: z.enum(DEVICE_IDS, BRIEF_MESSAGES.device).default(DEFAULT_DEVICE),
  template: z
    .enum(TEMPLATE_IDS, BRIEF_MESSAGES.template)
    .default(DEFAULT_TEMPLATE),
});

export const briefSchema = briefFieldsSchema.extend({
  referenceScreenshots: z
    .tuple([
      z.instanceof(File, { error: BRIEF_MESSAGES.screenshot(0) }),
      z.instanceof(File, { error: BRIEF_MESSAGES.screenshot(1) }),
      z.instanceof(File, { error: BRIEF_MESSAGES.screenshot(2) }),
    ])
    .readonly(),
  appIcon: z.instanceof(File, { error: BRIEF_MESSAGES.appIcon }),
});

export type BriefFields = z.output<typeof briefFieldsSchema>;
export type Brief = z.output<typeof briefSchema>;

export function firstProblem(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request body";
}

function imageProblem(brief: Brief): string | null {
  for (const shot of brief.referenceScreenshots) {
    if (!isBriefImageType(shot.type)) return BRIEF_MESSAGES.screenshotType;
    if (shot.size > IMAGE_MAX_BYTES) return BRIEF_MESSAGES.screenshotTooLarge;
  }
  if (!isBriefImageType(brief.appIcon.type)) return BRIEF_MESSAGES.appIconType;
  if (brief.appIcon.size > IMAGE_MAX_BYTES) {
    return BRIEF_MESSAGES.appIconTooLarge;
  }
  return null;
}

export function encodeBrief(brief: Brief): FormData {
  const body = new FormData();
  body.append("appName", brief.appName);
  body.append("pitch", brief.pitch);
  if (brief.audience) body.append("audience", brief.audience);
  body.append("category", brief.category);
  body.append("stylePreset", brief.stylePreset);
  body.append("language", brief.language);
  body.append("device", brief.device);
  body.append("template", brief.template);
  brief.referenceScreenshots.forEach((shot, i) => {
    body.append(`screenshot_${i}`, shot, shot.name);
  });
  body.append("app_icon", brief.appIcon, brief.appIcon.name);
  return body;
}

export function decodeBrief(
  body: FormData,
): { ok: true; brief: Brief } | { ok: false; message: string } {
  const audience = body.get("audience");
  const parsed = briefSchema.safeParse({
    appName: body.get("appName"),
    pitch: body.get("pitch"),
    audience: typeof audience === "string" ? audience : undefined,
    category: body.get("category"),
    stylePreset: body.get("stylePreset"),
    language: body.get("language") ?? undefined,
    device: body.get("device") ?? undefined,
    template: body.get("template") ?? undefined,
    referenceScreenshots: [0, 1, 2].map((i) => body.get(`screenshot_${i}`)),
    appIcon: body.get("app_icon"),
  });
  if (!parsed.success) {
    return { ok: false, message: firstProblem(parsed.error) };
  }
  if (!templateFits(parsed.data)) {
    return { ok: false, message: BRIEF_MESSAGES.templateDevice };
  }
  const problem = imageProblem(parsed.data);
  if (problem) return { ok: false, message: problem };
  return { ok: true, brief: parsed.data };
}
