import { describe, expect, test } from "vitest";
import type { BriefFields } from "./brief";
import { buildBrandHeroPrompt, buildPrompt, buildSplitPrompt } from "./prompts";

const brief: BriefFields = {
  appName: "Sweypee",
  pitch: "Swipe through your photos to keep or delete them.",
  category: "lifestyle",
  stylePreset: "friendly",
  language: "el",
  device: "iphone",
  template: "classic",
};

describe("buildBrandHeroPrompt", () => {
  test("asks for the icon, the exact app name and a native tagline, with no device", () => {
    const prompt = buildBrandHeroPrompt({ brief });
    expect(prompt).toContain("the attached image is the app icon");
    expect(prompt).toContain('the app name "Sweypee"');
    expect(prompt).toContain("tagline in Greek");
    expect(prompt).toContain("Greek alphabet");
    expect(prompt).not.toMatch(/iPhone|iPad/);
  });
});

describe("buildSplitPrompt", () => {
  test("asks for one phone across the middle, with the name and the tagline in their own halves", () => {
    const prompt = buildSplitPrompt({
      brief,
      palette: { background: "#111111", ink: "#FFFFFF", accent: "#FF5A36" },
    });
    expect(prompt).toContain("cut exactly down the vertical middle");
    expect(prompt).toContain("crossing the vertical middle line");
    expect(prompt).toContain('the app name "Sweypee"');
    expect(prompt).toContain("tagline in Greek");
    expect(prompt).toContain("two or three lines");
    expect(prompt).toContain("#111111");
  });

  test("falls back to the icon's color without a Set Palette", () => {
    expect(buildSplitPrompt({ brief })).toContain("the icon's main color");
  });
});

describe("buildBrandHeroPrompt safe area", () => {
  test("an iPhone Brand Hero warns about the crop, an iPad one does not", () => {
    const iphone = buildBrandHeroPrompt({ brief });
    const ipad = buildBrandHeroPrompt({ brief: { ...brief, device: "ipad" } });
    expect(iphone).toContain("the final image is cropped");
    expect(ipad).toContain("at least 10% empty padding");
    expect(ipad).not.toMatch(/cropped/i);
  });

  test("an iPhone Duo Brand Hero warns about the crop", () => {
    const duo = buildBrandHeroPrompt({
      brief: { ...brief, device: "iphone_duo" },
    });
    expect(duo).toContain("at least 10% empty padding");
    expect(duo).toContain("the final image is cropped");
  });
});

describe("buildPrompt", () => {
  test("names exactly two elements on the canvas and treats the reference as the screen", () => {
    const prompt = buildPrompt({ brief, role: "hero_feature" });
    expect(prompt).toContain("exactly two elements");
    expect(prompt).toContain(
      "the attached reference screenshot is the iPhone's screen",
    );
  });
});
