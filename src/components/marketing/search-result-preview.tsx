"use client";

import { useId, useState } from "react";
import { checkApple, type ImageFacts } from "@/lib/screenshot-sizes/check";

const MAX_SHOTS = 3;

type Shot = { id: string; name: string; url: string; note: string | null };

async function readShot(file: File): Promise<Shot> {
  const url = URL.createObjectURL(file);
  const bitmap = await createImageBitmap(file);
  const facts: ImageFacts = {
    width: bitmap.width,
    height: bitmap.height,
    mimeType: file.type,
    hasAlpha: false,
  };
  bitmap.close();
  const result = checkApple(facts);
  const note = result.matches.length
    ? null
    : `${facts.width}×${facts.height} is not an App Store size`;
  return {
    id: `${file.name}-${file.lastModified}-${url}`,
    name: file.name,
    url,
    note,
  };
}

export function SearchResultPreview() {
  const nameId = useId();
  const subtitleId = useId();
  const fileId = useId();
  const [name, setName] = useState("Your App");
  const [subtitle, setSubtitle] = useState("A short line that sells it");
  const [shots, setShots] = useState<Shot[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    try {
      const picked = [...files].slice(0, MAX_SHOTS);
      const next = await Promise.all(picked.map(readShot));
      for (const old of shots) URL.revokeObjectURL(old.url);
      setShots(next);
    } catch {
      setError("One of those files could not be read as an image.");
    }
  }

  const inputClass =
    "mt-1 w-full rounded-lg border bg-background px-3 py-2 text-body-lg";

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
      <div className="space-y-4">
        <div>
          <label htmlFor={nameId} className="text-sm font-medium">
            App name
          </label>
          <input
            id={nameId}
            className={inputClass}
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={subtitleId} className="text-sm font-medium">
            Subtitle
          </label>
          <input
            id={subtitleId}
            className={inputClass}
            maxLength={30}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={fileId} className="text-sm font-medium">
            Screenshots (first {MAX_SHOTS} are shown)
          </label>
          <input
            id={fileId}
            type="file"
            accept="image/png,image/jpeg"
            multiple
            className="mt-1 block w-full text-sm"
            onChange={(e) => void onFiles(e.target.files)}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {shots.some((s) => s.note) ? (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {shots.map((s) =>
              s.note ? (
                <li key={s.id}>
                  {s.name}: {s.note}. Check it with the size checker below.
                </li>
              ) : null,
            )}
          </ul>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Nothing is uploaded: the images stay in your browser.
        </p>
      </div>

      <div
        className="rounded-2xl border bg-white p-4 text-black"
        aria-label="App Store search result preview"
      >
        <div className="flex items-center gap-3">
          <div className="size-14 shrink-0 rounded-[14px] bg-neutral-200" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">
              {name || "Your App"}
            </p>
            <p className="truncate text-sm text-neutral-500">{subtitle}</p>
          </div>
          <span className="rounded-full bg-neutral-100 px-4 py-1 text-sm font-bold text-blue-600">
            GET
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {Array.from({ length: MAX_SHOTS }, (_, i) => {
            const shot = shots[i];
            return shot ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={shot.id}
                src={shot.url}
                alt={`Screenshot ${i + 1}: ${shot.name}`}
                className="aspect-[9/19.5] w-full rounded-xl border object-cover"
              />
            ) : (
              <div
                key={i}
                className="aspect-[9/19.5] w-full rounded-xl border border-dashed bg-neutral-50"
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
