import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { generations, transactions, users } from "@/lib/db/schema";
import { ensureUser } from "@/lib/identity/user-sync";
import { POST } from "./route";

const clerk = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => clerk);

const USER_ID = "u_route";

function png(): File {
  return new File([new Uint8Array(1024)], "shot.png", { type: "image/png" });
}

const ICON_PNG = await sharp({
  create: { width: 16, height: 16, channels: 3, background: "#1E3A8A" },
})
  .png()
  .toBuffer();

function post(
  fields: Record<string, string>,
  { withIcon = true }: { withIcon?: boolean } = {},
) {
  const body = new FormData();
  if (withIcon) {
    body.append(
      "app_icon",
      new File([new Uint8Array(ICON_PNG)], "icon.png", { type: "image/png" }),
    );
  }
  const base = {
    appName: "Acme",
    pitch: "Track calories from a meal photo, no manual logging.",
    category: "productivity",
    stylePreset: "friendly",
    ...fields,
  };
  for (const [key, value] of Object.entries(base)) body.append(key, value);
  for (const i of [0, 1, 2]) body.append(`screenshot_${i}`, png());
  return POST(
    new NextRequest("https://example.test/api/generations", {
      method: "POST",
      body,
    }),
  );
}

async function creditsOfUser() {
  const [row] = await db
    .select({ credits: users.credits })
    .from(users)
    .where(eq(users.id, USER_ID));
  return row?.credits;
}

beforeEach(async () => {
  clerk.auth.mockReset();
  clerk.auth.mockResolvedValue({ userId: USER_ID });
  clerk.currentUser.mockResolvedValue({
    emailAddresses: [{ emailAddress: "route@test" }],
  });
  await ensureUser({ userId: USER_ID, email: "route@test" });
  await db.update(users).set({ credits: 2 }).where(eq(users.id, USER_ID));
});

describe("POST /api/generations", () => {
  it("refuses an unknown Language with 400 before any Debit", async () => {
    const res = await post({ language: "klingon" });

    expect(res.status).toBe(400);
    expect(await creditsOfUser()).toBe(2);
    expect(await db.select().from(transactions)).toHaveLength(0);
    expect(await db.select().from(generations)).toHaveLength(0);
  });

  it("records the Language the Brief asked for", async () => {
    const res = await post({ language: "es" });

    expect(res.status).toBe(200);
    const [gen] = await db.select().from(generations);
    expect(gen?.language).toBe("es");
  });

  it("refuses an unknown Device with 400 before any Debit", async () => {
    const res = await post({ device: "android" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Choose iPhone or iPad." });
    expect(await creditsOfUser()).toBe(2);
    expect(await db.select().from(transactions)).toHaveLength(0);
    expect(await db.select().from(generations)).toHaveLength(0);
  });

  it("refuses a Brief without an App Icon with 400 before any Debit", async () => {
    const res = await post({}, { withIcon: false });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Please upload your app icon.",
    });
    expect(await creditsOfUser()).toBe(2);
    expect(await db.select().from(transactions)).toHaveLength(0);
    expect(await db.select().from(generations)).toHaveLength(0);
  });

  it("answers a full Brief with four images", async () => {
    const res = await post({});

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      generationId: expect.any(String),
      imageUrls: [
        expect.any(String),
        expect.any(String),
        expect.any(String),
        expect.any(String),
      ],
    });
  });

  it("records the Device the Brief asked for", async () => {
    const res = await post({ device: "ipad" });

    expect(res.status).toBe(200);
    const [gen] = await db.select().from(generations);
    expect(gen?.device).toBe("ipad");
  });

  it("treats a Brief without Device as iPhone", async () => {
    const res = await post({});

    expect(res.status).toBe(200);
    const [gen] = await db.select().from(generations);
    expect(gen?.device).toBe("iphone");
  });

  it("treats a Brief without Language as English", async () => {
    const res = await post({});

    expect(res.status).toBe(200);
    const [gen] = await db.select().from(generations);
    expect(gen?.language).toBe("en");
  });
});
