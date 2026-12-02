import { describe, expect, test } from "vitest";
import { STYLE_PRESETS } from "./presets";
import { buildBrandHeroPrompt, buildPrompt } from "./prompts";

const brief = {
  appName: "Sweypee",
  pitch: "Swipe through your photos to keep or delete them.",
  category: "Photo & Video",
  preset: STYLE_PRESETS.friendly,
  language: "el" as const,
};

describe("buildBrandHeroPrompt", () => {
  test("asks for the icon, the exact app name and a native tagline, with no device", () => {
    const prompt = buildBrandHeroPrompt(brief);
    expect(prompt).toContain("the attached image is the app icon");
    expect(prompt).toContain('the app name "Sweypee"');
    expect(prompt).toContain("tagline in Greek");
    expect(prompt).toContain("Greek alphabet");
    expect(prompt).not.toMatch(/iPhone|iPad/);
  });
});

describe("buildPrompt", () => {
  test("names exactly two elements on the canvas and treats the reference as the screen", () => {
    const prompt = buildPrompt({
      ...brief,
      role: "hero_feature",
      device: "iphone",
    });
    expect(prompt).toContain("exactly two elements");
    expect(prompt).toContain(
      "the attached reference screenshot is the iPhone's screen",
    );
  });
});
