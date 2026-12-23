import {
  BRIEF_MESSAGES,
  briefFieldsSchema,
  briefSchema,
  firstProblem,
  type Brief,
} from "@/lib/generation/brief";
import { DEFAULT_DEVICE, type DeviceId } from "@/lib/generation/devices";
import { DEFAULT_LANGUAGE, type LanguageId } from "@/lib/generation/languages";
import {
  CATEGORY_DEFAULT_PRESET,
  type CategoryId,
  type StylePresetId,
} from "@/lib/generation/presets";
import {
  DEFAULT_TEMPLATE,
  templateFits,
  type TemplateId,
} from "@/lib/generation/templates";

export type Slot =
  | { kind: "empty" }
  | { kind: "processing" }
  | { kind: "ready"; file: File; previewUrl: string };

export const SHOT_SLOTS = [0, 1, 2] as const;
export type ShotSlot = (typeof SHOT_SLOTS)[number];
export type SlotId = ShotSlot | "icon";

export type WizardStep = 0 | 1 | 2;

export type WizardDraft = {
  step: WizardStep;
  appName: string;
  pitch: string;
  audience: string;
  category: CategoryId | "";
  presetOverride: StylePresetId | null;
  language: LanguageId;
  device: DeviceId;
  template: TemplateId;
  shots: readonly [Slot, Slot, Slot];
  icon: Slot;
  error: string | null;
  notice: string | null;
};

export type DraftEvent =
  | {
      kind: "edited";
      fields: Partial<
        Pick<
          WizardDraft,
          "appName" | "pitch" | "audience" | "language" | "device" | "template"
        >
      >;
    }
  | { kind: "category chosen"; category: CategoryId | "" }
  | { kind: "preset chosen"; preset: StylePresetId }
  | { kind: "screenshots picked"; files: readonly [File, ...File[]] }
  | { kind: "file chosen"; slot: SlotId; file: File }
  | { kind: "slot cleared"; slot: SlotId }
  | { kind: "slot processed"; slot: SlotId; file: File; previewUrl: string }
  | { kind: "slot failed"; slot: SlotId }
  | { kind: "icon refused"; problem: string }
  | { kind: "next step" }
  | { kind: "previous step" }
  | { kind: "submitted" }
  | { kind: "generation failed"; message: string }
  | { kind: "started over" };

export type DraftEffect =
  | { kind: "process"; slot: SlotId; file: File }
  | { kind: "revoke"; url: string }
  | { kind: "send"; brief: Brief };

export type DraftUpdate = { draft: WizardDraft; effects: DraftEffect[] };

export const PROCESSING_FAILED =
  "Couldn't process that image. Please try a PNG or JPEG file.";

const EMPTY: Slot = { kind: "empty" };
const PROCESSING: Slot = { kind: "processing" };

export const INITIAL_DRAFT: WizardDraft = {
  step: 0,
  appName: "",
  pitch: "",
  audience: "",
  category: "",
  presetOverride: null,
  language: DEFAULT_LANGUAGE,
  device: DEFAULT_DEVICE,
  template: DEFAULT_TEMPLATE,
  shots: [EMPTY, EMPTY, EMPTY],
  icon: EMPTY,
  error: null,
  notice: null,
};

const STEPS: readonly WizardStep[] = [0, 1, 2];
export const LAST_STEP: WizardStep = 2;
const NEXT_STEP: Record<WizardStep, WizardStep> = { 0: 1, 1: 2, 2: 2 };
const PREVIOUS_STEP: Record<WizardStep, WizardStep> = { 0: 0, 1: 0, 2: 1 };

const APP_STEP_FIELDS = briefFieldsSchema.pick({
  appName: true,
  pitch: true,
  audience: true,
  category: true,
});

export function effectivePreset(draft: WizardDraft): StylePresetId | "" {
  if (draft.presetOverride) return draft.presetOverride;
  return draft.category ? CATEGORY_DEFAULT_PRESET[draft.category] : "";
}

export function effectiveTemplate(draft: WizardDraft): TemplateId {
  return templateFits(draft) ? draft.template : DEFAULT_TEMPLATE;
}

function uploadsProblem(draft: WizardDraft): string | null {
  for (const i of SHOT_SLOTS) {
    const shot = draft.shots[i];
    if (shot.kind === "processing") {
      return `Screenshot ${i + 1} is processing. Please wait.`;
    }
    if (shot.kind === "empty") return BRIEF_MESSAGES.screenshot(i);
  }
  if (draft.icon.kind === "processing") {
    return "Your app icon is processing. Please wait.";
  }
  if (draft.icon.kind === "empty") return BRIEF_MESSAGES.appIcon;
  return null;
}

const STEP_PROBLEM: Record<WizardStep, (draft: WizardDraft) => string | null> =
  {
    0: (draft) => {
      const parsed = APP_STEP_FIELDS.safeParse(draft);
      return parsed.success ? null : firstProblem(parsed.error);
    },
    1: uploadsProblem,
    2: (draft) => (effectivePreset(draft) ? null : BRIEF_MESSAGES.stylePreset),
  };

function withSlot({
  draft,
  slot,
  value,
}: {
  draft: WizardDraft;
  slot: SlotId;
  value: Slot;
}): WizardDraft {
  if (slot === "icon") return { ...draft, icon: value };
  const shots: [Slot, Slot, Slot] = [...draft.shots];
  shots[slot] = value;
  return { ...draft, shots };
}

function fileOf(slot: Slot): File | null {
  return slot.kind === "ready" ? slot.file : null;
}

export function previewUrls(draft: WizardDraft): string[] {
  return [...draft.shots, draft.icon].flatMap((slot) =>
    slot.kind === "ready" ? [slot.previewUrl] : [],
  );
}

function pickedNotice({
  picked,
  used,
}: {
  picked: number;
  used: number;
}): string | null {
  if (used === 0) {
    return `All 3 slots are full. Remove a screenshot to add more — none of the ${picked} picked were used.`;
  }
  if (picked > used) {
    return `Picked ${picked} — used the first ${used}. Remove a screenshot to add more.`;
  }
  return null;
}

function submit(draft: WizardDraft): DraftUpdate {
  for (const step of STEPS) {
    const problem = STEP_PROBLEM[step](draft);
    if (problem)
      return { draft: { ...draft, error: problem, step }, effects: [] };
  }
  const brief = briefSchema.safeParse({
    ...draft,
    stylePreset: effectivePreset(draft),
    template: effectiveTemplate(draft),
    referenceScreenshots: draft.shots.map(fileOf),
    appIcon: fileOf(draft.icon),
  });
  if (!brief.success) {
    return {
      draft: { ...draft, error: firstProblem(brief.error) },
      effects: [],
    };
  }
  return {
    draft: { ...draft, error: null },
    effects: [{ kind: "send", brief: brief.data }],
  };
}

function transition({
  draft,
  event,
}: {
  draft: WizardDraft;
  event: DraftEvent;
}): DraftUpdate {
  switch (event.kind) {
    case "edited":
      return { draft: { ...draft, ...event.fields }, effects: [] };
    case "category chosen":
      return {
        draft: { ...draft, category: event.category, presetOverride: null },
        effects: [],
      };
    case "preset chosen":
      return { draft: { ...draft, presetOverride: event.preset }, effects: [] };
    case "screenshots picked": {
      const empty = SHOT_SLOTS.filter((i) => draft.shots[i].kind === "empty");
      const jobs = empty.flatMap((slot, j) => {
        const file = event.files[j];
        return file ? [{ kind: "process" as const, slot, file }] : [];
      });
      const filled = jobs.reduce(
        (d, job) => withSlot({ draft: d, slot: job.slot, value: PROCESSING }),
        draft,
      );
      return {
        draft: {
          ...filled,
          notice: pickedNotice({
            picked: event.files.length,
            used: jobs.length,
          }),
        },
        effects: jobs,
      };
    }
    case "file chosen":
      return {
        draft: withSlot({ draft, slot: event.slot, value: PROCESSING }),
        effects: [{ kind: "process", slot: event.slot, file: event.file }],
      };
    case "slot cleared":
      return {
        draft: withSlot({ draft, slot: event.slot, value: EMPTY }),
        effects: [],
      };
    case "slot processed": {
      const ready: Slot = {
        kind: "ready",
        file: event.file,
        previewUrl: event.previewUrl,
      };
      const next = withSlot({ draft, slot: event.slot, value: ready });
      return {
        draft: event.slot === "icon" ? { ...next, error: null } : next,
        effects: [],
      };
    }
    case "slot failed":
      return {
        draft: {
          ...withSlot({ draft, slot: event.slot, value: EMPTY }),
          error: PROCESSING_FAILED,
        },
        effects: [],
      };
    case "icon refused":
      return {
        draft: {
          ...withSlot({ draft, slot: "icon", value: EMPTY }),
          error: event.problem,
        },
        effects: [],
      };
    case "next step": {
      const problem = STEP_PROBLEM[draft.step](draft);
      if (problem) return { draft: { ...draft, error: problem }, effects: [] };
      return {
        draft: {
          ...draft,
          error: null,
          notice: null,
          step: NEXT_STEP[draft.step],
        },
        effects: [],
      };
    }
    case "previous step":
      return {
        draft: {
          ...draft,
          error: null,
          notice: null,
          step: PREVIOUS_STEP[draft.step],
        },
        effects: [],
      };
    case "submitted":
      return submit(draft);
    case "generation failed":
      return { draft: { ...draft, error: event.message }, effects: [] };
    case "started over":
      return {
        draft: { ...draft, step: 0, error: null, notice: null },
        effects: [],
      };
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}

export function updateDraft({
  draft,
  event,
}: {
  draft: WizardDraft;
  event: DraftEvent;
}): DraftUpdate {
  const next = transition({ draft, event });
  const kept = new Set(previewUrls(next.draft));
  const revoked: DraftEffect[] = previewUrls(draft)
    .filter((url) => !kept.has(url))
    .map((url) => ({ kind: "revoke", url }));
  return { draft: next.draft, effects: [...revoked, ...next.effects] };
}
