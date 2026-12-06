import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { generations, transactions, users } from "@/lib/db/schema";
import { ensureUser } from "@/lib/identity/user-sync";
import { generateImage } from "@/lib/openrouter";
import { POST } from "./route";

const clerk = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => clerk);

const USER_ID = "u_route_pin";

const ICON = new Uint8Array(
  await sharp({
    create: { width: 16, height: 16, channels: 3, background: "#1E3A8A" },
  })
    .png()
    .toBuffer(),
);

const VALID: Record<string, string> = {
  appName: "Acme",
  pitch: "Track calories from a meal photo, no manual logging.",
  audience: "Busy parents",
  category: "productivity",
  stylePreset: "friendly",
  language: "el",
  device: "ipad",
};

type Files = Record<string, File | null>;

function validFiles(): Files {
  return {
    screenshot_0: new File([new Uint8Array(1024)], "a.jpg", {
      type: "image/jpeg",
    }),
    screenshot_1: new File([new Uint8Array(1024)], "b.jpg", {
      type: "image/jpeg",
    }),
    screenshot_2: new File([new Uint8Array(1024)], "c.jpg", {
      type: "image/jpeg",
    }),
    app_icon: new File([ICON], "icon.png", { type: "image/png" }),
  };
}

function post({
  fields = {},
  files = {},
}: {
  fields?: Record<string, string | null>;
  files?: Files;
}) {
  const body = new FormData();
  for (const [key, value] of Object.entries({ ...VALID, ...fields })) {
    if (value !== null) body.append(key, value);
  }
  for (const [key, value] of Object.entries({ ...validFiles(), ...files })) {
    if (value) body.append(key, value, value.name);
  }
  return POST(
    new NextRequest("https://example.test/api/generations", {
      method: "POST",
      body,
    }),
  );
}

async function expectNoDebit() {
  const [row] = await db
    .select({ credits: users.credits })
    .from(users)
    .where(eq(users.id, USER_ID));
  expect(row?.credits).toBe(2);
  expect(await db.select().from(transactions)).toHaveLength(0);
  expect(await db.select().from(generations)).toHaveLength(0);
}

const big = (type: string) =>
  new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big", { type });

beforeEach(async () => {
  clerk.auth.mockReset();
  clerk.auth.mockResolvedValue({ userId: USER_ID });
  clerk.currentUser.mockResolvedValue({
    emailAddresses: [{ emailAddress: "pin@test" }],
  });
  await ensureUser({ userId: USER_ID, email: "pin@test" });
  await db.update(users).set({ credits: 2 }).where(eq(users.id, USER_ID));
});

describe("POST /api/generations 400s before the Debit (characterization)", () => {
  it("answers a body that is not multipart with its message", async () => {
    const res = await POST(
      new NextRequest("https://example.test/api/generations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Expected multipart/form-data" });
    await expectNoDebit();
  });

  it.each<
    [string, { fields?: Record<string, string | null>; files?: Files }, string]
  >([
    [
      "no app name",
      { fields: { appName: null } },
      "Invalid input: expected string, received null",
    ],
    [
      "a blank app name",
      { fields: { appName: "   " } },
      "Too small: expected string to have >=1 characters",
    ],
    [
      "a 61-character app name",
      { fields: { appName: "x".repeat(61) } },
      "Too big: expected string to have <=60 characters",
    ],
    [
      "no pitch",
      { fields: { pitch: null } },
      "Invalid input: expected string, received null",
    ],
    [
      "a 9-character pitch",
      { fields: { pitch: "123456789" } },
      "Pitch must be at least 10 characters.",
    ],
    [
      "a 201-character pitch",
      { fields: { pitch: "x".repeat(201) } },
      "Pitch must be 200 characters or fewer.",
    ],
    [
      "a 121-character audience",
      { fields: { audience: "x".repeat(121) } },
      "Audience must be 120 characters or fewer.",
    ],
    [
      "no category",
      { fields: { category: null } },
      "Invalid input: expected string, received null",
    ],
    [
      "an empty category",
      { fields: { category: "" } },
      "Too small: expected string to have >=1 characters",
    ],
    [
      "no style preset",
      { fields: { stylePreset: null } },
      'Invalid option: expected one of "friendly"|"professional"|"minimal"|"bold"',
    ],
    [
      "an unknown style preset",
      { fields: { stylePreset: "loud" } },
      'Invalid option: expected one of "friendly"|"professional"|"minimal"|"bold"',
    ],
    [
      "an unknown Language",
      { fields: { language: "klingon" } },
      "Choose a supported language.",
    ],
    [
      "an unknown Device",
      { fields: { device: "watch" } },
      "Choose iPhone or iPad.",
    ],
    [
      "no screenshot_0",
      { files: { screenshot_0: null } },
      "Missing screenshot_0",
    ],
    [
      "no screenshot_1",
      { files: { screenshot_1: null } },
      "Missing screenshot_1",
    ],
    [
      "no screenshot_2",
      { files: { screenshot_2: null } },
      "Missing screenshot_2",
    ],
    [
      "no App Icon",
      { files: { app_icon: null } },
      "Please upload your app icon.",
    ],
    [
      "a WebP screenshot",
      {
        files: {
          screenshot_1: new File([new Uint8Array(8)], "b.webp", {
            type: "image/webp",
          }),
        },
      },
      "Screenshots must be JPEG or PNG.",
    ],
    [
      "a screenshot over 5 MB",
      { files: { screenshot_2: big("image/png") } },
      "Screenshot too large after compression.",
    ],
    [
      "a GIF App Icon",
      {
        files: {
          app_icon: new File([new Uint8Array(8)], "i.gif", {
            type: "image/gif",
          }),
        },
      },
      "Please upload your app icon as a PNG or JPEG.",
    ],
    [
      "an App Icon over 5 MB",
      { files: { app_icon: big("image/jpeg") } },
      "App icon too large after compression.",
    ],
  ])("refuses %s", async (_name, input, message) => {
    const res = await post(input);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: message });
    await expectNoDebit();
  });

  it("accepts a Category outside the wizard's list today", async () => {
    vi.mocked(generateImage).mockClear();
    const res = await post({ fields: { category: "made up" } });
    expect(res.status).toBe(200);
  });
});
