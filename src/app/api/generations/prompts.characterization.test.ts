import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { ensureUser } from "@/lib/identity/user-sync";
import { generateImage } from "@/lib/openrouter";
import { POST } from "./route";

const clerk = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => clerk);

const USER_ID = "u_prompt_pin";

const NAVY_ICON = new Uint8Array(
  await sharp({
    create: { width: 16, height: 16, channels: 3, background: "#1E3A8A" },
  })
    .png()
    .toBuffer(),
);

function shot(name: string) {
  return new File([new TextEncoder().encode(name)], `${name}.jpg`, {
    type: "image/jpeg",
  });
}

async function promptsSentFor({
  fields,
  icon,
}: {
  fields: Record<string, string>;
  icon: Uint8Array<ArrayBuffer>;
}) {
  vi.mocked(generateImage).mockClear();
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  body.append("screenshot_0", shot("ref-0"));
  body.append("screenshot_1", shot("ref-1"));
  body.append("screenshot_2", shot("ref-2"));
  body.append("app_icon", new File([icon], "icon.png", { type: "image/png" }));
  const res = await POST(
    new NextRequest("https://example.test/api/generations", {
      method: "POST",
      body,
    }),
  );
  expect(res.status).toBe(200);
  return vi
    .mocked(generateImage)
    .mock.calls.map(
      ([{ prompt, aspectRatio, imageSize, referenceImages }]) =>
        `--- reference ${referenceImages?.[0]?.slice(0, 40)} | ${aspectRatio} | ${imageSize}\n${prompt}`,
    )
    .join("\n\n");
}

beforeEach(async () => {
  clerk.auth.mockResolvedValue({ userId: USER_ID });
  clerk.currentUser.mockResolvedValue({
    emailAddresses: [{ emailAddress: "prompt@test" }],
  });
  await ensureUser({ userId: USER_ID, email: "prompt@test" });
  await db.update(users).set({ credits: 5 }).where(eq(users.id, USER_ID));
});

describe("prompts sent to the image model (characterization)", () => {
  it("Greek iPad Brief with audience and a readable icon", async () => {
    const sent = await promptsSentFor({
      fields: {
        appName: "Sweypee",
        pitch: "Swipe through your photos to keep or delete them!",
        audience: "People with a full camera roll.",
        category: "lifestyle",
        stylePreset: "bold",
        language: "el",
        device: "ipad",
      },
      icon: NAVY_ICON,
    });
    await expect(sent).toMatchFileSnapshot(
      "./__snapshots__/prompts-el-ipad.txt",
    );
  });

  it("English iPhone Brief with no audience and an unreadable icon", async () => {
    const sent = await promptsSentFor({
      fields: {
        appName: "Acme",
        pitch: "Track calories from a meal photo, no manual logging",
        category: "dev tools",
        stylePreset: "minimal",
      },
      icon: new TextEncoder().encode("not an image"),
    });
    await expect(sent).toMatchFileSnapshot(
      "./__snapshots__/prompts-en-iphone.txt",
    );
  });
});
