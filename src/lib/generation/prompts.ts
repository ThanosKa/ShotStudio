import { DEVICES, type DeviceId } from "./devices";
import { LANGUAGES, type LanguageId } from "./languages";
import type { StylePreset } from "./presets";

export type ShotRole = "hero_feature" | "differentiator" | "another_feature";

export type ShotInput = {
  appName: string;
  pitch: string;
  audience?: string;
  category: string;
  role: ShotRole;
  preset: StylePreset;
  language: LanguageId;
  device: DeviceId;
  palette?: SetPalette;
};

/** One set of colors shared by every image of a Set, so the images read as one series. */
export type SetPalette = {
  background: string;
  ink: string;
  accent: string;
};

export type BrandHeroInput = Omit<ShotInput, "role" | "device">;

const ROLE_INTENT: Record<ShotRole, string> = {
  hero_feature:
    "the hook — lead with the single biggest outcome the app delivers",
  differentiator:
    "the journey — show one specific action the app makes effortless",
  another_feature: "the closer — supporting feature or moment of trust",
};

function stripTrailingPunctuation(s: string): string {
  return s.replace(/[.!?]+$/u, "").trimEnd();
}

function aboutLines(input: BrandHeroInput): string[] {
  const audience = input.audience
    ? stripTrailingPunctuation(input.audience)
    : undefined;
  return [
    `What the app does: ${stripTrailingPunctuation(input.pitch)}.`,
    ...(audience ? [`For: ${audience}.`] : []),
  ];
}

function taglineLine({
  input,
  words,
}: {
  input: BrandHeroInput;
  words: string;
}): string {
  const language = LANGUAGES[input.language];
  return `Tagline: a punchy ${words} word marketing tagline in ${language.label}, written as native ${language.label} copy (not a translation of an English line), every word spelled exactly, in the ${language.script}. Voice: ${input.preset.voice}. Write it about what the user gets from what this image shows; leave device and platform names out of it. Set it in one or two lines and color the single most important word with the accent color.`;
}

function paletteLine(palette: SetPalette): string {
  return `Background: identical on every image of this Set — a soft vertical gradient from ${palette.background} at the top to a slightly deeper shade of ${palette.background} at the bottom, plain, with at most one large soft shape in a lighter tint of it. Tagline text in ${palette.ink}; the highlighted word in ${palette.accent}.`;
}

function safeAreaLine(device: DeviceId | "brand"): string {
  const cropNote =
    device === "iphone" || device === "brand"
      ? " — the final image is cropped to a narrower aspect ratio, so anything near the side edges is cut off."
      : ".";
  return `Safe area: keep every element inside the centre 80% of the canvas, with at least 10% empty padding on the left edge and 10% on the right edge${cropNote}`;
}

export function buildPrompt(input: ShotInput): string {
  const device = DEVICES[input.device];
  return [
    `App Store screenshot for "${input.appName}" (${input.category}).`,
    `Shot role: ${input.role} — ${ROLE_INTENT[input.role]}.`,
    ...aboutLines(input),
    `Canvas: portrait. It holds exactly two elements, top to bottom: the tagline, then the ${device.label} showing the app. Everything else is background.`,
    taglineLine({ input, words: "2-7" }),
    `Typography: ${input.preset.typography}.`,
    `Device: ${device.mockup}`,
    `Screen: the attached reference screenshot is the ${device.label}'s screen, reproduced exactly as captured: same layout, text, colors, photos and status bar. It is the only UI in the image.`,
    input.palette
      ? paletteLine(input.palette)
      : "Background: a soft backdrop in the reference's own theme (light behind a light app, dark behind a dark app), built from its dominant palette. Use 1-2 accent colors sampled from the reference, sparingly, for the highlighted tagline word and at most one subtle decorative shape.",
    safeAreaLine(input.device),
  ].join("\n");
}

export function buildBrandHeroPrompt(input: BrandHeroInput): string {
  return [
    `App Store brand hero image for "${input.appName}" (${input.category}): the first image in the listing, the app's poster.`,
    ...aboutLines(input),
    `Canvas: portrait. It holds exactly three elements, stacked and centered top to bottom: the app icon, the app name "${input.appName}", then the tagline. Everything else is background.`,
    "Icon: the attached image is the app icon. Reproduce it exactly — same shape, colors and proportions — as a large rounded-square tile with a soft shadow, about a third of the canvas width.",
    `App name: "${input.appName}" spelled exactly, bold, directly under the icon, about as wide as the icon.`,
    taglineLine({ input, words: "2-5" }),
    `Typography: ${input.preset.typography}.`,
    input.palette
      ? `${paletteLine(input.palette)} App name in ${input.palette.ink}. Simple and poster-like, with the icon as the only object.`
      : "Background: built from the icon's own colors — a calm gradient or flat field in its main color or its darkest color, with at most a few large, soft shapes echoing the icon's forms. Bold, simple and poster-like, with the icon as the only object.",
    safeAreaLine("brand"),
  ].join("\n");
}
