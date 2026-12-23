import { describe, expect, it } from "vitest";
import { decodeBrief, encodeBrief, type Brief } from "./brief";

function file(name: string, type = "image/png", size = 8): File {
  return new File([new Uint8Array(size)], name, { type });
}

function brief(overrides: Partial<Brief> = {}): Brief {
  return {
    appName: "Acme",
    pitch: "Track calories from a meal photo.",
    audience: "Busy parents",
    category: "dev tools",
    stylePreset: "professional",
    language: "el",
    device: "ipad",
    template: "classic",
    referenceScreenshots: [
      file("a.png"),
      file("b.jpg", "image/jpeg"),
      file("c.png"),
    ],
    appIcon: file("icon.png"),
    ...overrides,
  };
}

function entries(body: FormData): [string, string][] {
  return [...body.entries()].map(([key, value]) => [
    key,
    typeof value === "string" ? value : `File(${value.name}, ${value.type})`,
  ]);
}

function body(
  fields: Record<string, string | null> = {},
  files: Record<string, File | null> = {},
): FormData {
  const out = encodeBrief(brief());
  for (const [key, value] of Object.entries({ ...fields, ...files })) {
    out.delete(key);
    if (value !== null) out.append(key, value);
  }
  return out;
}

function summary(b: Brief) {
  const describeFile = (f: File) => `${f.name} ${f.type} ${f.size}`;
  return {
    ...b,
    referenceScreenshots: b.referenceScreenshots.map(describeFile),
    appIcon: describeFile(b.appIcon),
  };
}

function messageFor(formData: FormData): string | undefined {
  const decoded = decodeBrief(formData);
  return decoded.ok ? undefined : decoded.message;
}

const BIG = 5 * 1024 * 1024 + 1;

describe("encodeBrief", () => {
  it("writes the fields, then the three Reference Screenshots, then the App Icon", () => {
    expect(entries(encodeBrief(brief()))).toEqual([
      ["appName", "Acme"],
      ["pitch", "Track calories from a meal photo."],
      ["audience", "Busy parents"],
      ["category", "dev tools"],
      ["stylePreset", "professional"],
      ["language", "el"],
      ["device", "ipad"],
      ["template", "classic"],
      ["screenshot_0", "File(a.png, image/png)"],
      ["screenshot_1", "File(b.jpg, image/jpeg)"],
      ["screenshot_2", "File(c.png, image/png)"],
      ["app_icon", "File(icon.png, image/png)"],
    ]);
  });

  it("leaves out an absent audience", () => {
    const keys = [...encodeBrief(brief({ audience: undefined })).keys()];
    expect(keys).not.toContain("audience");
  });
});

describe("decodeBrief", () => {
  it("reads back the Brief encodeBrief wrote", () => {
    const sent = brief();
    const decoded = decodeBrief(encodeBrief(sent));

    expect(decoded.ok && summary(decoded.brief)).toEqual(summary(sent));
  });

  it("accepts the iPhone Duo Device", () => {
    const decoded = decodeBrief(encodeBrief(brief({ device: "iphone_duo" })));

    expect(decoded.ok && decoded.brief.device).toBe("iphone_duo");
  });

  it("trims the text and drops a blank audience", () => {
    const decoded = decodeBrief(
      body({
        appName: "  Acme  ",
        pitch: "  Track calories.  ",
        audience: "   ",
      }),
    );

    expect(decoded.ok && decoded.brief).toMatchObject({
      appName: "Acme",
      pitch: "Track calories.",
      audience: undefined,
    });
  });

  it("accepts Split iPhone for iPhone and refuses it for other Devices", () => {
    const iphone = decodeBrief(
      encodeBrief(brief({ template: "split", device: "iphone" })),
    );
    expect(iphone.ok && iphone.brief.template).toBe("split");
    for (const device of ["ipad", "iphone_duo"] as const) {
      expect(
        messageFor(encodeBrief(brief({ template: "split", device }))),
      ).toBe(
        "Split iPhone only works with iPhone. Choose Classic for this device.",
      );
    }
  });

  it("defaults to English, iPhone and Classic", () => {
    const decoded = decodeBrief(
      body({ language: null, device: null, template: null }),
    );

    expect(decoded.ok && decoded.brief).toMatchObject({
      language: "en",
      device: "iphone",
      template: "classic",
    });
  });

  it("accepts the longest app name, pitch and audience", () => {
    const decoded = decodeBrief(
      body({
        appName: "x".repeat(60),
        pitch: "x".repeat(200),
        audience: "x".repeat(120),
      }),
    );

    expect(decoded.ok).toBe(true);
  });

  it.each<
    [string, Record<string, string | null>, Record<string, File | null>, string]
  >([
    ["no app name", { appName: null }, {}, "Please enter an app name."],
    ["a blank app name", { appName: "   " }, {}, "Please enter an app name."],
    [
      "a 61-character app name",
      { appName: "x".repeat(61) },
      {},
      "Please shorten your app name to 60 characters or fewer.",
    ],
    ["no pitch", { pitch: null }, {}, "Pitch must be at least 10 characters."],
    [
      "a 9-character pitch",
      { pitch: " 123456789 " },
      {},
      "Pitch must be at least 10 characters.",
    ],
    [
      "a 201-character pitch",
      { pitch: "x".repeat(201) },
      {},
      "Pitch must be 200 characters or fewer.",
    ],
    [
      "a 121-character audience",
      { audience: "x".repeat(121) },
      {},
      "Audience must be 120 characters or fewer.",
    ],
    ["no category", { category: null }, {}, "Please select a category."],
    [
      "an unknown category",
      { category: "made up" },
      {},
      "Please select a category.",
    ],
    [
      "no style preset",
      { stylePreset: null },
      {},
      "Please select a style preset.",
    ],
    [
      "an unknown style preset",
      { stylePreset: "loud" },
      {},
      "Please select a style preset.",
    ],
    [
      "an unknown Language",
      { language: "klingon" },
      {},
      "Choose a supported language.",
    ],
    [
      "an unknown Device",
      { device: "watch" },
      {},
      "Choose iPhone, iPhone Duo or iPad.",
    ],
    [
      "an unknown Template",
      { template: "collage" },
      {},
      "Choose the Classic or Split iPhone template.",
    ],
    [
      "no screenshot_0",
      {},
      { screenshot_0: null },
      "Please upload screenshot 1.",
    ],
    [
      "no screenshot_1",
      {},
      { screenshot_1: null },
      "Please upload screenshot 2.",
    ],
    [
      "no screenshot_2",
      {},
      { screenshot_2: null },
      "Please upload screenshot 3.",
    ],
    ["no App Icon", {}, { app_icon: null }, "Please upload your app icon."],
    [
      "a WebP screenshot",
      {},
      { screenshot_1: file("b.webp", "image/webp") },
      "Screenshots must be JPEG or PNG.",
    ],
    [
      "a screenshot over 5 MB",
      {},
      { screenshot_2: file("c.png", "image/png", BIG) },
      "Screenshot too large after compression.",
    ],
    [
      "a GIF App Icon",
      {},
      { app_icon: file("i.gif", "image/gif") },
      "Please upload your app icon as a PNG or JPEG.",
    ],
    [
      "an App Icon over 5 MB",
      {},
      { app_icon: file("i.jpg", "image/jpeg", BIG) },
      "App icon too large after compression.",
    ],
  ])("refuses %s", (_name, fields, files, message) => {
    expect(messageFor(body(fields, files))).toBe(message);
  });

  it("accepts a screenshot and an App Icon of exactly 5 MB", () => {
    const fiveMb = BIG - 1;
    const decoded = decodeBrief(
      encodeBrief(
        brief({
          referenceScreenshots: [
            file("a.png", "image/png", fiveMb),
            file("b.png"),
            file("c.png"),
          ],
          appIcon: file("icon.png", "image/png", fiveMb),
        }),
      ),
    );
    expect(decoded.ok).toBe(true);
  });

  it("names the first problem: fields, then missing files, then file types and sizes", () => {
    expect(
      messageFor(
        body(
          { stylePreset: null },
          { screenshot_0: null, app_icon: file("i.gif", "image/gif") },
        ),
      ),
    ).toBe("Please select a style preset.");
    expect(
      messageFor(
        body(
          {},
          {
            screenshot_2: null,
            app_icon: null,
            screenshot_0: file("a.gif", "image/gif"),
          },
        ),
      ),
    ).toBe("Please upload screenshot 3.");
    expect(
      messageFor(
        body(
          {},
          {
            screenshot_1: file("b.png", "image/png", BIG),
            screenshot_2: file("c.gif", "image/gif"),
          },
        ),
      ),
    ).toBe("Screenshot too large after compression.");
  });
});
