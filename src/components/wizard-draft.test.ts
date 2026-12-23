import { describe, expect, it } from "vitest";
import {
  INITIAL_DRAFT,
  updateDraft,
  type DraftEvent,
  type DraftUpdate,
  type SlotId,
  type WizardDraft,
} from "./wizard-draft";

function file(name: string) {
  return new File(["raw"], name, { type: "image/png" });
}

function files(...names: [string, ...string[]]): [File, ...File[]] {
  const [first, ...rest] = names;
  return [file(first), ...rest.map(file)];
}

function run(
  events: DraftEvent[],
  from: WizardDraft = INITIAL_DRAFT,
): DraftUpdate {
  return events.reduce<DraftUpdate>(
    (acc, event) => updateDraft({ draft: acc.draft, event }),
    { draft: from, effects: [] },
  );
}

function ready(slot: SlotId, name = `${String(slot)}.jpg`): DraftEvent[] {
  return [
    { kind: "file chosen", slot, file: file(name) },
    {
      kind: "slot processed",
      slot,
      file: file(name),
      previewUrl: `blob:${name}`,
    },
  ];
}

const APP_DETAILS: DraftEvent[] = [
  {
    kind: "edited",
    fields: {
      appName: "  Acme  ",
      pitch: "  Track calories from a meal photo.  ",
      audience: "   ",
    },
  },
  { kind: "category chosen", category: "dev tools" },
];

const ALL_UPLOADS: DraftEvent[] = [
  ...ready(0),
  ...ready(1),
  ...ready(2),
  ...ready("icon"),
];

describe("picking several screenshots", () => {
  it("fills the three empty slots with the first three of five and says so", () => {
    const files = ["1", "2", "3", "4", "5"].map(file);
    const [a, b, c, d, e] = files;
    if (!a || !b || !c || !d || !e) throw new Error("five files");

    const { draft, effects } = run([
      { kind: "screenshots picked", files: [a, b, c, d, e] },
    ]);

    expect(effects).toEqual([
      { kind: "process", slot: 0, file: a },
      { kind: "process", slot: 1, file: b },
      { kind: "process", slot: 2, file: c },
    ]);
    expect(draft.shots.map((s) => s.kind)).toEqual([
      "processing",
      "processing",
      "processing",
    ]);
    expect(draft.notice).toBe(
      "Picked 5 — used the first 3. Remove a screenshot to add more.",
    );
  });

  it("uses none when every slot is full and says how many were dropped", () => {
    const { draft, effects } = run([
      ...ready(0),
      ...ready(1),
      ...ready(2),
      { kind: "screenshots picked", files: [file("x"), file("y")] },
    ]);

    expect(effects).toEqual([]);
    expect(draft.notice).toBe(
      "All 3 slots are full. Remove a screenshot to add more — none of the 2 picked were used.",
    );
  });

  it("skips a slot that is filled or still processing", () => {
    const x = file("x");
    const { draft, effects } = run([
      ...ready(0),
      { kind: "file chosen", slot: 1, file: file("b") },
      { kind: "screenshots picked", files: [x, file("y")] },
    ]);

    expect(effects).toEqual([{ kind: "process", slot: 2, file: x }]);
    expect(draft.shots.map((s) => s.kind)).toEqual([
      "ready",
      "processing",
      "processing",
    ]);
    expect(draft.notice).toBe(
      "Picked 2 — used the first 1. Remove a screenshot to add more.",
    );
  });

  it("clears an earlier notice when every picked file was used", () => {
    const { draft } = run([
      ...ready(0),
      ...ready(1),
      ...ready(2),
      { kind: "screenshots picked", files: [file("x")] },
      { kind: "slot cleared", slot: 1 },
      { kind: "screenshots picked", files: [file("y")] },
    ]);

    expect(draft.notice).toBeNull();
  });
});

describe("processing an upload", () => {
  it("empties the slot and explains when compression fails", () => {
    const { draft } = run([
      { kind: "file chosen", slot: 1, file: file("b") },
      { kind: "slot failed", slot: 1 },
    ]);

    expect(draft.shots[1]).toEqual({ kind: "empty" });
    expect(draft.error).toBe(
      "Couldn't process that image. Please try a PNG or JPEG file.",
    );
  });

  it("empties the icon slot with the reason when the icon is refused", () => {
    const problem =
      "Please upload a square app icon, such as your 1024×1024 PNG.";
    const { draft } = run([
      { kind: "file chosen", slot: "icon", file: file("icon") },
      { kind: "icon refused", problem },
    ]);

    expect(draft.icon).toEqual({ kind: "empty" });
    expect(draft.error).toBe(problem);
  });

  it("clears the error once an icon is processed, but not for a screenshot", () => {
    const failed: DraftEvent[] = [
      { kind: "file chosen", slot: 0, file: file("a") },
      { kind: "slot failed", slot: 0 },
    ];

    expect(run([...failed, ...ready(1)]).draft.error).not.toBeNull();
    expect(run([...failed, ...ready("icon")]).draft.error).toBeNull();
  });

  it("keeps a notice under an error, so it shows again when the error clears", () => {
    const { draft } = run([
      { kind: "screenshots picked", files: files("1", "2", "3", "4") },
      { kind: "file chosen", slot: "icon", file: file("icon") },
      { kind: "slot failed", slot: "icon" },
      ...ready("icon"),
    ]);

    expect(draft.error).toBeNull();
    expect(draft.notice).toBe(
      "Picked 4 — used the first 3. Remove a screenshot to add more.",
    );
  });

  it("revokes a preview once it is replaced or removed, and no other", () => {
    const replaced = run([
      ...ready(0, "old"),
      ...ready(1, "kept"),
      { kind: "file chosen", slot: 0, file: file("new") },
    ]);
    const cleared = run([
      ...ready("icon", "icon"),
      { kind: "slot cleared", slot: "icon" },
    ]);

    expect(replaced.effects).toContainEqual({
      kind: "revoke",
      url: "blob:old",
    });
    expect(replaced.effects).not.toContainEqual({
      kind: "revoke",
      url: "blob:kept",
    });
    expect(cleared.effects).toEqual([{ kind: "revoke", url: "blob:icon" }]);
  });
});

describe("moving between steps", () => {
  it.each<[string, DraftEvent[], string]>([
    ["no app name", [], "Please enter an app name."],
    [
      "no category",
      [{ kind: "edited", fields: { appName: "Acme", pitch: "A long pitch." } }],
      "Please select a category.",
    ],
  ])("stays on step 1 with %s", (_, events, message) => {
    const { draft } = run([...events, { kind: "next step" }]);

    expect(draft.step).toBe(0);
    expect(draft.error).toBe(message);
  });

  it.each<[string, DraftEvent[], string]>([
    ["no screenshot", [], "Please upload screenshot 1."],
    [
      "a screenshot still processing",
      [...ready(0), { kind: "file chosen", slot: 1, file: file("b") }],
      "Screenshot 2 is processing. Please wait.",
    ],
    [
      "no icon",
      [...ready(0), ...ready(1), ...ready(2)],
      "Please upload your app icon.",
    ],
    [
      "the icon still processing",
      [
        ...ready(0),
        ...ready(1),
        ...ready(2),
        { kind: "file chosen", slot: "icon", file: file("icon") },
      ],
      "Your app icon is processing. Please wait.",
    ],
  ])("stays on step 2 with %s", (_, events, message) => {
    const { draft } = run([
      ...APP_DETAILS,
      { kind: "next step" },
      ...events,
      { kind: "next step" },
    ]);

    expect(draft.step).toBe(1);
    expect(draft.error).toBe(message);
  });

  it("stays on step 3 without a style preset", () => {
    const { draft } = run([
      ...APP_DETAILS,
      { kind: "next step" },
      ...ALL_UPLOADS,
      { kind: "next step" },
      { kind: "category chosen", category: "" },
      { kind: "next step" },
    ]);

    expect(draft.step).toBe(2);
    expect(draft.error).toBe("Please select a style preset.");
  });

  it("clears the error and the notice when a step passes", () => {
    const processed = ([0, 1, 2] as const).map((slot): DraftEvent => ({
      kind: "slot processed",
      slot,
      file: file(`${slot}.jpg`),
      previewUrl: `blob:${slot}`,
    }));
    const before: DraftEvent[] = [
      ...APP_DETAILS,
      { kind: "next step" },
      { kind: "screenshots picked", files: files("1", "2", "3", "4") },
      ...processed,
      { kind: "next step" },
    ];
    const blocked = run(before).draft;
    expect(blocked.error).toBe("Please upload your app icon.");
    expect(blocked.notice).not.toBeNull();

    const { draft } = run([...before, ...ready("icon"), { kind: "next step" }]);

    expect(draft.step).toBe(2);
    expect(draft.error).toBeNull();
    expect(draft.notice).toBeNull();
  });

  it("goes back a step and clears the error and the notice", () => {
    const { draft } = run([
      ...APP_DETAILS,
      { kind: "next step" },
      { kind: "screenshots picked", files: files("1", "2", "3", "4") },
      { kind: "slot failed", slot: 0 },
      { kind: "previous step" },
    ]);

    expect(draft.step).toBe(0);
    expect(draft.error).toBeNull();
    expect(draft.notice).toBeNull();
  });
});

describe("submitting", () => {
  it("sends the trimmed Brief with the category's preset and the processed files", () => {
    const { effects } = run([
      ...APP_DETAILS,
      ...ALL_UPLOADS,
      { kind: "submitted" },
    ]);
    const send = effects.find((e) => e.kind === "send");
    if (send?.kind !== "send") throw new Error("no send effect");

    expect(send.brief).toMatchObject({
      appName: "Acme",
      pitch: "Track calories from a meal photo.",
      audience: undefined,
      category: "dev tools",
      stylePreset: "professional",
      language: "en",
      device: "iphone",
      template: "classic",
    });
    expect(send.brief.referenceScreenshots.map((f) => f.name)).toEqual([
      "0.jpg",
      "1.jpg",
      "2.jpg",
    ]);
    expect(send.brief.appIcon.name).toBe("icon.jpg");
  });

  it("sends Split iPhone for iPhone and Classic once the Device can't have it", () => {
    const sent = (fields: Partial<WizardDraft>) => {
      const send = run([
        ...APP_DETAILS,
        ...ALL_UPLOADS,
        { kind: "edited", fields: { template: "split" } },
        { kind: "edited", fields },
        { kind: "submitted" },
      ]).effects.find((e) => e.kind === "send");
      return send?.kind === "send" ? send.brief.template : null;
    };

    expect(sent({ device: "iphone" })).toBe("split");
    expect(sent({ device: "ipad" })).toBe("classic");
  });

  it("sends a chosen preset until the category changes", () => {
    const sent = (events: DraftEvent[]) => {
      const send = run([
        ...APP_DETAILS,
        ...ALL_UPLOADS,
        ...events,
      ]).effects.find((e) => e.kind === "send");
      return send?.kind === "send" ? send.brief.stylePreset : null;
    };

    expect(
      sent([
        { kind: "preset chosen", preset: "minimal" },
        { kind: "submitted" },
      ]),
    ).toBe("minimal");
    expect(
      sent([
        { kind: "preset chosen", preset: "minimal" },
        { kind: "category chosen", category: "games" },
        { kind: "submitted" },
      ]),
    ).toBe("bold");
  });

  it("sends nothing and returns to the first step with a problem", () => {
    const { draft, effects } = run([
      ...APP_DETAILS,
      { kind: "next step" },
      { kind: "next step" },
      { kind: "edited", fields: { appName: "" } },
      { kind: "submitted" },
    ]);

    expect(effects).toEqual([]);
    expect(draft.step).toBe(0);
    expect(draft.error).toBe("Please enter an app name.");
  });

  it("shows the server's message when generation fails, and starting over keeps the Brief", () => {
    const failed = run([
      ...APP_DETAILS,
      { kind: "next step" },
      ...ALL_UPLOADS,
      { kind: "next step" },
      { kind: "submitted" },
      { kind: "generation failed", message: "stop here" },
    ]).draft;
    const restarted = run([{ kind: "started over" }], failed).draft;

    expect(failed.error).toBe("stop here");
    expect(restarted.step).toBe(0);
    expect(restarted.error).toBeNull();
    expect(restarted.appName).toBe("  Acme  ");
    expect(restarted.shots.map((s) => s.kind)).toEqual([
      "ready",
      "ready",
      "ready",
    ]);
  });
});
