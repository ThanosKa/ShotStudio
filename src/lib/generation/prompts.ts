import type { BriefFields } from "./brief";
import { DEVICES, type Device } from "./devices";
import { LANGUAGES } from "./languages";
import { STYLE_PRESETS } from "./presets";
import type { ShotRole } from "./shot-roles";

export type SetPalette = {
  background: string;
  ink: string;
  accent: string;
};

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

function aboutLines(brief: BriefFields): string[] {
  const audience = brief.audience
    ? stripTrailingPunctuation(brief.audience)
    : undefined;
  return [
    `What the app does: ${stripTrailingPunctuation(brief.pitch)}.`,
    ...(audience ? [`For: ${audience}.`] : []),
  ];
}

function taglineLine({
  brief,
  words,
  lines = "one or two lines",
}: {
  brief: BriefFields;
  words: string;
  lines?: string;
}): string {
  const language = LANGUAGES[brief.language];
  return `Tagline: a punchy ${words} word marketing tagline in ${language.label}, written as native ${language.label} copy (not a translation of an English line), every word spelled exactly, in the ${language.script}. Voice: ${STYLE_PRESETS[brief.stylePreset].voice}. Write it about what the user gets from what this image shows; leave device and platform names out of it. Set it in ${lines} and color the single most important word with the accent color.`;
}

function paletteLine(palette: SetPalette): string {
  return `Background: identical on every image of this Set — a soft vertical gradient from ${palette.background} at the top to a slightly deeper shade of ${palette.background} at the bottom, plain, with at most one large soft shape in a lighter tint of it. Tagline text in ${palette.ink}; the highlighted word in ${palette.accent}.`;
}

function trimsSides({ aspectRatio, width, height }: Device): boolean {
  const [ratioWidth, ratioHeight] = aspectRatio;
  return width * ratioHeight < height * ratioWidth;
}

function safeAreaLine(device: Device): string {
  const cropNote = trimsSides(device)
    ? " — the final image is cropped to a narrower aspect ratio, so anything near the side edges is cut off."
    : ".";
  return `Safe area: keep every element inside the centre 80% of the canvas, with at least 10% empty padding on the left edge and 10% on the right edge${cropNote}`;
}

export function buildPrompt({
  brief,
  role,
  palette,
}: {
  brief: BriefFields;
  role: ShotRole;
  palette?: SetPalette;
}): string {
  const device = DEVICES[brief.device];
  return [
    `App Store screenshot for "${brief.appName}" (${brief.category}).`,
    `Shot role: ${role} — ${ROLE_INTENT[role]}.`,
    ...aboutLines(brief),
    `Canvas: portrait. It holds exactly two elements, top to bottom: the tagline, then the ${device.label} showing the app. Everything else is background.`,
    taglineLine({ brief, words: "2-7" }),
    `Typography: ${STYLE_PRESETS[brief.stylePreset].typography}.`,
    `Device: ${device.mockup}`,
    `Screen: the attached reference screenshot is the ${device.label}'s screen, reproduced exactly as captured: same layout, text, colors, photos and status bar. It is the only UI in the image.`,
    palette
      ? paletteLine(palette)
      : "Background: a soft backdrop in the reference's own theme (light behind a light app, dark behind a dark app), built from its dominant palette. Use 1-2 accent colors sampled from the reference, sparingly, for the highlighted tagline word and at most one subtle decorative shape.",
    safeAreaLine(device),
  ].join("\n");
}

export function buildBrandHeroPrompt({
  brief,
  palette,
}: {
  brief: BriefFields;
  palette?: SetPalette;
}): string {
  return [
    `App Store brand hero image for "${brief.appName}" (${brief.category}): the first image in the listing, the app's poster.`,
    ...aboutLines(brief),
    `Canvas: portrait. It holds exactly three elements, stacked and centered top to bottom: the app icon, the app name "${brief.appName}", then the tagline. Everything else is background.`,
    "Icon: the attached image is the app icon. Reproduce it exactly — same shape, colors and proportions — as a large rounded-square tile with a soft shadow, about a third of the canvas width.",
    `App name: "${brief.appName}" spelled exactly, bold, directly under the icon, about as wide as the icon.`,
    taglineLine({ brief, words: "2-5" }),
    `Typography: ${STYLE_PRESETS[brief.stylePreset].typography}.`,
    palette
      ? `${paletteLine(palette)} App name in ${palette.ink}. Simple and poster-like, with the icon as the only object.`
      : "Background: built from the icon's own colors — a calm gradient or flat field in its main color or its darkest color, with at most a few large, soft shapes echoing the icon's forms. Bold, simple and poster-like, with the icon as the only object.",
    safeAreaLine(DEVICES[brief.device]),
  ].join("\n");
}

export function buildSplitPrompt({
  brief,
  palette,
}: {
  brief: BriefFields;
  palette?: SetPalette;
}): string {
  const { label } = DEVICES[brief.device];
  return [
    `One wide App Store panorama for "${brief.appName}" (${brief.category}). It will be cut exactly down the vertical middle into two portrait screenshots shown side by side, so the left half and the right half must each work as its own poster.`,
    ...aboutLines(brief),
    `Centre: one large ${label} with a thin black bezel, tilted about 15 degrees clockwise, crossing the vertical middle line so roughly half of it is in each half. It is seen flat from the front, not in perspective, fills the lower two thirds of the canvas, and its bottom runs off the bottom edge.`,
    `Screen: the second attached image is the ${label}'s screen, reproduced exactly as captured: same layout, text, colors, photos and status bar. It is the only UI in the image.`,
    `Left half, top left, above the ${label}: the app icon (first attached image, reproduced exactly as a rounded-square tile with a soft shadow), and under it the app name "${brief.appName}", spelled exactly, in bold.`,
    `Right half, top right, above the ${label}: the tagline.`,
    taglineLine({ brief, words: "2-5", lines: "two or three lines" }),
    `Text safety: the icon, app name and tagline each stay completely inside their own half, at least 8% of the canvas width away from the vertical middle line and from the outer edges. Only the ${label} and the background cross the middle. Draw no divider or seam.`,
    `Typography: ${STYLE_PRESETS[brief.stylePreset].typography}. Large and bold.`,
    palette
      ? `${paletteLine(palette)} App name in ${palette.ink}. The background is one continuous scene across both halves.`
      : "Background: one continuous soft vertical gradient across both halves, built from the icon's main color, with at most one large soft shape in a lighter tint.",
    "Nothing else in the image.",
  ].join("\n");
}
