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
    const prompt = buildBrandHeroPrompt({ ...brief, device: "iphone" });
    expect(prompt).toContain("the attached image is the app icon");
    expect(prompt).toContain('the app name "Sweypee"');
    expect(prompt).toContain("tagline in Greek");
    expect(prompt).toContain("Greek alphabet");
    expect(prompt).not.toMatch(/iPhone|iPad/);
  });
});

describe("buildBrandHeroPrompt safe area", () => {
  test("an iPhone Brand Hero warns about the crop, an iPad one does not", () => {
    const iphone = buildBrandHeroPrompt({ ...brief, device: "iphone" });
    const ipad = buildBrandHeroPrompt({ ...brief, device: "ipad" });
    expect(iphone).toContain("the final image is cropped");
    expect(ipad).toContain("at least 10% empty padding");
    expect(ipad).not.toMatch(/cropped/i);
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
