"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEVICE_IDS, DEVICES, type DeviceId } from "@/lib/generation/devices";
import { LANGUAGE_IDS, LANGUAGES } from "@/lib/generation/languages";
import {
  AUDIENCE_MAX_CHARS,
  PITCH_MAX_CHARS,
  PITCH_MIN_CHARS,
  encodeBrief,
  type Brief,
} from "@/lib/generation/brief";
import {
  CATEGORY_IDS,
  STYLE_PRESETS,
  formatCategory,
} from "@/lib/generation/presets";
import {
  TEMPLATES,
  templateFits,
  type TemplateId,
} from "@/lib/generation/templates";
import { TemplatePreview } from "@/components/template-preview";
import { DottedGlowBackground } from "@/components/ui/dotted-glow-background";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { BuyCreditsPanel } from "@/components/buy-credits-panel";
import { ResultPanel } from "@/components/result-panel";
import { WizardStepper, WIZARD_STEPS } from "@/components/wizard-stepper";
import { parseApiError } from "@/lib/http";
import { checkAppIcon } from "@/lib/image/app-icon";
import { compressImage } from "@/lib/image/compress";
import { cn } from "@/lib/utils";
import {
  INITIAL_DRAFT,
  LAST_STEP,
  SHOT_SLOTS,
  effectivePreset,
  effectiveTemplate,
  previewUrls,
  updateDraft,
  type DraftEvent,
  type Slot,
  type SlotId,
  type WizardDraft,
} from "@/components/wizard-draft";

const generationResponseSchema = z.object({
  imageUrls: z.array(z.string()).optional(),
});

const GENERATION_FAILED =
  "Couldn't generate your screenshots. Please try again.";

const SHOT_LABELS = [
  "Hero feature",
  "Differentiator",
  "Another feature",
] as const;

type Phase =
  | { kind: "editing" }
  | { kind: "submitting" }
  | { kind: "done"; images: string[] };

async function requestGeneration(
  brief: Brief,
): Promise<{ imageUrls: string[] } | { error: string }> {
  try {
    const fd = encodeBrief(brief);
    const res = await fetch("/api/generations", {
      method: "POST",
      body: fd,
    });
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok || !data || typeof data !== "object") {
      return { error: parseApiError({ data, fallback: GENERATION_FAILED }) };
    }
    const ok = generationResponseSchema.safeParse(data);
    if (!ok.success || !ok.data.imageUrls?.length) {
      return { error: GENERATION_FAILED };
    }
    return { imageUrls: ok.data.imageUrls };
  } catch (err) {
    return { error: err instanceof Error ? err.message : GENERATION_FAILED };
  }
}

export function Wizard({ hasCredits }: { hasCredits: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const latest = useRef(draft);

  useMountEffect(() => () => {
    for (const url of previewUrls(latest.current)) URL.revokeObjectURL(url);
  });

  function dispatch(event: DraftEvent) {
    const result = updateDraft({ draft: latest.current, event });
    latest.current = result.draft;
    setDraft(result.draft);
    for (const effect of result.effects) {
      switch (effect.kind) {
        case "revoke":
          URL.revokeObjectURL(effect.url);
          break;
        case "process":
          void processIntoSlot(effect);
          break;
        case "send":
          void send(effect.brief);
          break;
        default: {
          const _exhaustive: never = effect;
          return _exhaustive;
        }
      }
    }
  }

  async function processIntoSlot({ slot, file }: { slot: SlotId; file: File }) {
    try {
      if (slot === "icon") {
        const problem = await checkAppIcon(file);
        if (problem) {
          dispatch({ kind: "icon refused", problem });
          return;
        }
      }
      const compressed = await compressImage(file);
      dispatch({
        kind: "slot processed",
        slot,
        file: compressed,
        previewUrl: URL.createObjectURL(compressed),
      });
    } catch {
      dispatch({ kind: "slot failed", slot });
    }
  }

  async function send(brief: Brief) {
    setPhase({ kind: "submitting" });
    const result = await requestGeneration(brief);
    if ("error" in result) {
      setPhase({ kind: "editing" });
      dispatch({ kind: "generation failed", message: result.error });
      return;
    }
    setPhase({ kind: "done", images: result.imageUrls });
    router.refresh();
  }

  function reset() {
    setPhase({ kind: "editing" });
    dispatch({ kind: "started over" });
  }

  if (phase.kind === "done") {
    return (
      <ResultPanel
        images={phase.images}
        appName={draft.appName}
        language={draft.language}
        device={draft.device}
        onReset={reset}
      />
    );
  }

  if (phase.kind === "submitting") {
    return (
      <GeneratingPanel
        device={draft.device}
        template={effectiveTemplate(draft)}
      />
    );
  }

  if (!hasCredits) return <BuyCreditsPanel />;

  const { step, error, notice } = draft;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <WizardStepper current={step} />

      <div className="mt-12 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        Step {step + 1} of {WIZARD_STEPS.length}
      </div>
      <h2 className="mt-2 text-center text-3xl font-semibold tracking-tight sm:text-4xl">
        {WIZARD_STEPS[step]}
      </h2>

      <Card className="mt-10 border-border/60">
        <CardContent className="space-y-10 p-8 sm:p-12">
          <div>
            {step === 0 && <StepApp draft={draft} dispatch={dispatch} />}
            {step === 1 && (
              <StepScreenshots draft={draft} dispatch={dispatch} />
            )}
            {step === 2 && <StepStyle draft={draft} dispatch={dispatch} />}
          </div>

          {error && (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          {!error && notice && (
            <output
              aria-live="polite"
              className="block text-sm text-muted-foreground"
            >
              {notice}
            </output>
          )}

          <div className="flex items-center justify-between border-t border-border/60 pt-6">
            {step > 0 ? (
              <Button
                variant="outline"
                onClick={() => dispatch({ kind: "previous step" })}
              >
                Back
              </Button>
            ) : (
              <span />
            )}
            {step < LAST_STEP ? (
              <Button onClick={() => dispatch({ kind: "next step" })}>
                Continue
              </Button>
            ) : (
              <Button onClick={() => dispatch({ kind: "submitted" })} size="lg">
                Generate
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type StepProps = {
  draft: WizardDraft;
  dispatch: (event: DraftEvent) => void;
};

function StepApp({ draft, dispatch }: StepProps) {
  const { appName, pitch, audience, category, language, device } = draft;
  const pitchChars = pitch.trim().length;
  const audienceChars = audience.trim().length;
  const pitchInvalid =
    pitchChars > 0 &&
    (pitchChars < PITCH_MIN_CHARS || pitchChars > PITCH_MAX_CHARS);
  const audienceInvalid = audienceChars > AUDIENCE_MAX_CHARS;
  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="appName">App name</Label>
          <Input
            id="appName"
            value={appName}
            onChange={(e) =>
              dispatch({ kind: "edited", fields: { appName: e.target.value } })
            }
            placeholder="My Awesome App"
            autoComplete="off"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="category">Category</Label>
          <Combobox
            items={CATEGORY_IDS}
            value={category}
            onValueChange={(v) =>
              dispatch({
                kind: "category chosen",
                category: CATEGORY_IDS.find((id) => id === v) ?? "",
              })
            }
            itemToStringLabel={formatCategory}
          >
            <ComboboxInput id="category" placeholder="Select a category" />
            <ComboboxContent className="dark">
              <ComboboxEmpty>
                No matching categories. Try a different search.
              </ComboboxEmpty>
              <ComboboxList>
                {(item: string) => (
                  <ComboboxItem key={item} value={item}>
                    {formatCategory(item)}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="language">Language</Label>
          <Select
            value={language}
            onValueChange={(v) => {
              const picked = LANGUAGE_IDS.find((id) => id === v);
              if (picked) {
                dispatch({ kind: "edited", fields: { language: picked } });
              }
            }}
          >
            <SelectTrigger id="language" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="dark">
              {LANGUAGE_IDS.map((id) => (
                <SelectItem key={id} value={id}>
                  {LANGUAGES[id].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            The language of your taglines.
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="device">Device</Label>
          <Select
            value={device}
            onValueChange={(v) => {
              const picked = DEVICE_IDS.find((id) => id === v);
              if (picked) {
                dispatch({ kind: "edited", fields: { device: picked } });
              }
            }}
          >
            <SelectTrigger id="device" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="dark">
              {DEVICE_IDS.map((id) => (
                <SelectItem key={id} value={id}>
                  {DEVICES[id].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Shots come out at {DEVICES[device].width}×{DEVICES[device].height}.
          </p>
        </div>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="pitch">Pitch</Label>
          <span
            className={cn(
              "font-mono text-[10px] uppercase tracking-widest",
              pitchChars === 0 && "text-muted-foreground",
              pitchInvalid && "text-red-400",
              !pitchInvalid &&
                pitchChars >= PITCH_MIN_CHARS &&
                "text-emerald-400",
            )}
          >
            {pitchChars}/{PITCH_MAX_CHARS}
          </span>
        </div>
        <Textarea
          id="pitch"
          value={pitch}
          onChange={(e) =>
            dispatch({ kind: "edited", fields: { pitch: e.target.value } })
          }
          placeholder="Track calories by snapping a photo of your meal."
          rows={3}
          maxLength={PITCH_MAX_CHARS + 50}
        />
        <p className="text-xs text-muted-foreground">
          What problem does it solve? One sentence is plenty — we&apos;ll write
          the headline for you.
        </p>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="audience">
            Who is it for?{" "}
            <span className="text-muted-foreground">(optional)</span>
          </Label>
          <span
            className={cn(
              "font-mono text-[10px] uppercase tracking-widest",
              audienceChars === 0 && "text-muted-foreground",
              audienceInvalid && "text-red-400",
              !audienceInvalid && audienceChars > 0 && "text-emerald-400",
            )}
          >
            {audienceChars}/{AUDIENCE_MAX_CHARS}
          </span>
        </div>
        <Input
          id="audience"
          value={audience}
          onChange={(e) =>
            dispatch({ kind: "edited", fields: { audience: e.target.value } })
          }
          placeholder="Busy parents, fitness coaches, college students"
          maxLength={AUDIENCE_MAX_CHARS + 30}
        />
      </div>
    </div>
  );
}

function StepScreenshots({ draft, dispatch }: StepProps) {
  const { device, shots, icon } = draft;
  function onFile({ slot, file }: { slot: SlotId; file: File | null }) {
    dispatch(
      file
        ? { kind: "file chosen", slot, file }
        : { kind: "slot cleared", slot },
    );
  }
  const filledShots = shots.filter((s) => s.kind === "ready").length;
  const allFilled = filledShots === 3;
  const filled = filledShots + (icon.kind === "ready" ? 1 : 0);
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-3xl font-semibold tracking-tight">
            {filled}
            <span className="text-muted-foreground"> / 4</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload your square app icon and 3 {DEVICES[device].label}{" "}
            screenshots, PNG or JPEG. The icon opens your set; each screenshot
            role tells the AI which feature to highlight.
          </p>
        </div>
        <Button asChild variant="outline" disabled={allFilled}>
          <label className={cn(allFilled && "cursor-not-allowed opacity-50")}>
            Browse
            <input
              type="file"
              accept="image/png,image/jpeg"
              multiple
              className="sr-only"
              onChange={(e) => {
                const [first, ...rest] = Array.from(e.target.files ?? []);
                if (first) {
                  dispatch({
                    kind: "screenshots picked",
                    files: [first, ...rest],
                  });
                }
                e.target.value = "";
              }}
            />
          </label>
        </Button>
      </div>
      <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <ScreenshotTile
          inputId="app-icon"
          position={1}
          label="App icon"
          removeLabel="Remove app icon"
          aspectRatio="1 / 1"
          shot={icon}
          onFile={(file) => onFile({ slot: "icon", file })}
        />
        {SHOT_SLOTS.map((slot) => (
          <ScreenshotTile
            key={slot}
            inputId={`shot-${slot}`}
            position={slot + 2}
            label={SHOT_LABELS[slot]}
            removeLabel={`Remove screenshot ${slot + 1}`}
            aspectRatio={`${DEVICES[device].width} / ${DEVICES[device].height}`}
            shot={shots[slot]}
            onFile={(file) => onFile({ slot, file })}
          />
        ))}
      </div>
    </div>
  );
}

function ScreenshotTile({
  inputId,
  position,
  label,
  removeLabel,
  aspectRatio,
  shot,
  onFile,
}: {
  inputId: string;
  position: number;
  label: string;
  removeLabel: string;
  aspectRatio: string;
  shot: Slot;
  onFile: (f: File | null) => void;
}) {
  return (
    <div className="group/tile space-y-3">
      <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {String(position).padStart(2, "0")} · {label}
      </div>
      <div className="relative">
        <label
          htmlFor={inputId}
          style={{ aspectRatio }}
          className={cn(
            "relative flex cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-foreground/[0.02] transition hover:border-foreground/40 hover:bg-foreground/[0.04]",
            shot.kind === "ready" && "border-solid",
          )}
        >
          {shot.kind === "ready" ? (
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={shot.previewUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : shot.kind === "processing" ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground" />
              <span className="text-xs">Processing</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <span className="text-2xl leading-none">+</span>
              <span className="text-xs">Click to upload</span>
            </div>
          )}
          <input
            id={inputId}
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {shot.kind === "ready" && (
          <button
            type="button"
            aria-label={removeLabel}
            onClick={() => onFile(null)}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-background/80 text-foreground opacity-0 backdrop-blur transition hover:bg-background group-hover/tile:opacity-100 focus-visible:opacity-100"
          >
            <span className="text-sm leading-none">×</span>
          </button>
        )}
      </div>
    </div>
  );
}

function TemplatePicker({ draft, dispatch }: StepProps) {
  const { device, shots, icon } = draft;
  const chosen = effectiveTemplate(draft);
  const offered = Object.values(TEMPLATES).filter(({ id }) =>
    templateFits({ template: id, device }),
  );
  if (offered.length < 2) return null;
  const previewOf = (slot: Slot) =>
    slot.kind === "ready" ? slot.previewUrl : undefined;
  return (
    <div className="space-y-4 border-b border-border/60 pb-8">
      <h3 className="font-medium">Template</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {offered.map((t) => {
          const active = chosen === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() =>
                dispatch({ kind: "edited", fields: { template: t.id } })
              }
              className={cn(
                "rounded-xl border p-5 text-left transition",
                active
                  ? "border-foreground bg-foreground/5"
                  : "border-border hover:border-foreground/40",
              )}
            >
              <TemplatePreview
                template={t.id}
                icon={previewOf(icon)}
                screens={[
                  previewOf(shots[0]),
                  previewOf(shots[1]),
                  previewOf(shots[2]),
                ]}
              />
              <div className="mt-4 font-medium">{t.label}</div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepStyle({ draft, dispatch }: StepProps) {
  const { category } = draft;
  const preset = effectivePreset(draft);
  return (
    <div className="space-y-6">
      <TemplatePicker draft={draft} dispatch={dispatch} />
      <h3 className="font-medium">Style</h3>
      {category && (
        <p className="text-sm text-muted-foreground">
          Auto-picked for{" "}
          <span className="text-foreground">{formatCategory(category)}</span>.
          Override if you&apos;d rather.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.values(STYLE_PRESETS).map((p) => {
          const active = preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => dispatch({ kind: "preset chosen", preset: p.id })}
              className={cn(
                "rounded-xl border p-5 text-left transition",
                active
                  ? "border-foreground bg-foreground/5"
                  : "border-border hover:border-foreground/40",
              )}
            >
              <div className="font-medium">{p.label}</div>
              <p className="mt-1 text-sm text-muted-foreground">{p.voice}</p>
              <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {p.typography}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SHOT_OUTPUT_LABELS: Record<TemplateId, readonly string[]> = {
  classic: ["Brand hero", "Hero feature", "Differentiator", "Another feature"],
  split: [
    "Split iPhone, left",
    "Split iPhone, right",
    "Differentiator",
    "Another feature",
  ],
};

function GeneratingPanel({
  device,
  template,
}: {
  device: DeviceId;
  template: TemplateId;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mx-auto max-w-md rounded-xl border border-border bg-card px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-foreground" />
          <span className="font-medium">Generating your set</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Creating 4 images · 30–120 seconds.
        </p>
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-foreground/10">
          <span className="block h-full animate-generating-progress rounded-full bg-foreground" />
        </div>
      </div>
      <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {SHOT_OUTPUT_LABELS[template].map((label, i) => (
          <GeneratingTile
            key={i}
            index={i}
            label={label}
            aspectRatio={`${DEVICES[device].width} / ${DEVICES[device].height}`}
          />
        ))}
      </div>
    </div>
  );
}

function GeneratingTile({
  index,
  label,
  aspectRatio,
}: {
  index: number;
  label: string;
  aspectRatio: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-[#1a1a1a]",
      )}
      style={{ aspectRatio }}
    >
      <DottedGlowBackground
        className="pointer-events-none"
        gap={14}
        radius={1.4}
        colorDarkVar="--color-muted-foreground"
        glowColorDarkVar="--color-muted-foreground"
        colorLightVar="--color-muted-foreground"
        glowColorLightVar="--color-muted-foreground"
        opacity={0.6}
        speedMin={0.3}
        speedMax={1.1}
        speedScale={0.85}
      />
      <div className="absolute left-4 top-4 z-10 flex items-center gap-2 text-xs text-foreground/80">
        <span className="relative inline-flex h-2 w-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-foreground/60" />
          <span className="relative inline-block h-2 w-2 rounded-full bg-foreground" />
        </span>
        <span>Creating {label.toLowerCase()}</span>
      </div>
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-foreground/10 px-3 py-1 font-mono text-[10px] text-muted-foreground">
        {String(index + 1).padStart(2, "0")}
      </span>
    </div>
  );
}
