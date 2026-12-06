export const STYLE_PRESET_IDS = [
  "friendly",
  "professional",
  "minimal",
  "bold",
] as const;

export type StylePresetId = (typeof STYLE_PRESET_IDS)[number];

export type StylePreset = {
  id: StylePresetId;
  label: string;
  typography: string;
  voice: string;
};

export const STYLE_PRESETS: Record<StylePresetId, StylePreset> = {
  friendly: {
    id: "friendly",
    label: "Friendly",
    typography: "rounded sans-serif, generous letter-spacing, warm and humane",
    voice: "warm, plainspoken, talks-to-a-peer",
  },
  professional: {
    id: "professional",
    label: "Professional",
    typography: "Inter or system sans, sharp, restrained, technical",
    voice: "confident, declarative, no fluff",
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    typography: "restrained sans, plenty of whitespace, type does the work",
    voice: "considered, short sentences, calm",
  },
  bold: {
    id: "bold",
    label: "Bold",
    typography: "oversized display sans, sticker-energy, headlines first",
    voice: "punchy, direct, single verb hooks",
  },
};

export function formatCategory(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase());
}

export const CATEGORY_IDS = [
  "productivity",
  "wellness",
  "finance",
  "games",
  "social",
  "education",
  "lifestyle",
  "dev tools",
  "other",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_DEFAULT_PRESET: Record<CategoryId, StylePresetId> = {
  productivity: "minimal",
  wellness: "friendly",
  finance: "professional",
  games: "bold",
  social: "friendly",
  education: "minimal",
  lifestyle: "friendly",
  "dev tools": "professional",
  other: "minimal",
};
