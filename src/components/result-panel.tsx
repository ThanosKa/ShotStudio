"use client";

import { useState } from "react";
import JSZip from "jszip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DEVICES, type DeviceId } from "@/lib/generation/devices";
import { LANGUAGES, type LanguageId } from "@/lib/generation/languages";

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "shotstudio"
  );
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(",");
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function saveZip({
  images,
  slug,
  language,
  device,
}: {
  images: string[];
  slug: string;
  language: LanguageId;
  device: DeviceId;
}): Promise<boolean> {
  try {
    const zip = new JSZip();
    images.forEach((src, i) => {
      zip.file(
        `${slug}-${language}-${device}-shot-${i + 1}.png`,
        dataUrlToBytes(src),
      );
    });
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-${language}-${device}-shots.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function ResultPanel({
  images,
  appName,
  language,
  device,
  onReset,
}: {
  images: string[];
  appName: string;
  language: LanguageId;
  device: DeviceId;
  onReset: () => void;
}) {
  const slug = slugify(appName);
  const [zipping, setZipping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadAll() {
    setZipping(true);
    setError(null);
    const saved = await saveZip({ images, slug, language, device });
    if (!saved) setError("Couldn't build the ZIP. Please try again.");
    setZipping(false);
  }

  return (
    <Card className="mx-auto max-w-5xl">
      <CardHeader>
        <CardTitle>Your screenshot set is ready</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Privacy-first · nothing is stored on our side
        </p>
        <p className="text-sm text-muted-foreground">
          {DEVICES[device].label}, {DEVICES[device].width}×
          {DEVICES[device].height} · Taglines in {LANGUAGES[language].label}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {images.map((src, i) => (
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              key={i}
              src={src}
              alt={`Shot ${i + 1}`}
              className="w-full rounded-md border"
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => void downloadAll()}
            size="lg"
            disabled={zipping}
          >
            {zipping ? "Preparing ZIP…" : "Download all (.zip)"}
          </Button>
          <Button variant="outline" onClick={onReset}>
            Create another set
          </Button>
        </div>
        {error && (
          <p className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
