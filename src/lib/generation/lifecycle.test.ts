import { eq } from "drizzle-orm";
import sharp from "sharp";
import { describe, expect, test, vi } from "vitest";
import { db, keepRequestAliveUntil } from "@/lib/db";
import { ensureUser } from "@/lib/identity/user-sync";
import { generations, transactions, users } from "@/lib/db/schema";
import { generateImage } from "@/lib/openrouter";
import { refundAbandonedGenerations, runGeneration } from "./lifecycle";

function makeFile(name = "shot.png", type = "image/png", size = 1024): File {
  return new File([new Uint8Array(size)], name, { type });
}

const ICON_PNG = await sharp({
  create: { width: 64, height: 64, channels: 3, background: "#1E3A8A" },
})
  .png()
  .toBuffer();

function appIcon(): File {
  return new File([new Uint8Array(ICON_PNG)], "icon.png", {
    type: "image/png",
  });
}

function shotPrompts(): string[] {
  return vi
    .mocked(generateImage)
    .mock.calls.map(([args]) => args.prompt)
    .filter((prompt) => prompt.includes("Shot role:"));
}

function inputFor(userId: string) {
  return {
    userId,
    appName: "Acme",
    pitch: "Track calories from a meal photo, no manual logging.",
    audience: "Busy parents",
    category: "productivity",
    stylePreset: "friendly" as const,
    language: "en" as const,
    device: "iphone" as const,
    screenshots: [makeFile(), makeFile(), makeFile()] as [File, File, File],
    appIcon: appIcon(),
  };
}

describe("runGeneration", () => {
  test("returns insufficient_credits when balance is 0; no rows written", async () => {
    await ensureUser({ userId: "u_zero", email: "u_zero@test" });

    const outcome = await runGeneration(inputFor("u_zero"));

    expect(outcome.kind).toBe("insufficient_credits");

    const gens = await db
      .select()
      .from(generations)
      .where(eq(generations.userId, "u_zero"));
    expect(gens).toHaveLength(0);

    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "u_zero"));
    expect(txs).toHaveLength(0);
  });

  test("happy path: balance −1, one usage row, generation complete, four image URLs", async () => {
    await ensureUser({ userId: "u_ok", email: "u_ok@test" });
    await db.update(users).set({ credits: 3 }).where(eq(users.id, "u_ok"));

    const outcome = await runGeneration(inputFor("u_ok"));

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    expect(outcome.imageUrls).toHaveLength(4);
    for (const url of outcome.imageUrls) {
      expect(url.startsWith("data:image/png;base64,")).toBe(true);
    }

    const [u] = await db
      .select({ credits: users.credits })
      .from(users)
      .where(eq(users.id, "u_ok"));
    expect(u?.credits).toBe(2);

    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "u_ok"));
    expect(txs).toHaveLength(1);
    expect(txs[0]?.type).toBe("usage");
    expect(txs[0]?.amount).toBe(-1);

    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.id, outcome.generationId));
    expect(gen?.status).toBe("complete");
    expect(gen?.completedAt).not.toBeNull();
  });

  test("a Brief with Language el asks the image model for a Greek Tagline and records el", async () => {
    await userWithCredits("u_el", 2);
    vi.mocked(generateImage).mockClear();

    const outcome = await runGeneration({
      ...inputFor("u_el"),
      language: "el",
    });

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    const prompts = vi
      .mocked(generateImage)
      .mock.calls.map(([args]) => args.prompt);
    expect(prompts).toHaveLength(4);
    for (const prompt of prompts) {
      expect(prompt).toContain("tagline in Greek");
      expect(prompt).toContain("Greek alphabet");
      expect(prompt).not.toContain("tagline in English");
    }
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.id, outcome.generationId));
    expect(gen?.language).toBe("el");
  });

  test("a Brief with Language en asks for an English Tagline and records en", async () => {
    await userWithCredits("u_en", 2);
    vi.mocked(generateImage).mockClear();

    const outcome = await runGeneration(inputFor("u_en"));

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    const prompts = vi
      .mocked(generateImage)
      .mock.calls.map(([args]) => args.prompt);
    for (const prompt of prompts) {
      expect(prompt).toContain("tagline in English");
    }
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.id, outcome.generationId));
    expect(gen?.language).toBe("en");
  });

  test("a non-English Generation whose shots fail is refunded exactly once", async () => {
    await userWithCredits("u_de_fail", 2);
    vi.mocked(generateImage).mockRejectedValue(new Error("openrouter down"));

    const outcome = await runGeneration({
      ...inputFor("u_de_fail"),
      language: "de",
    });

    expect(outcome.kind).toBe("failed_and_refunded");
    expect(await creditsOf("u_de_fail")).toBe(2);
    expect(await refundsOf("u_de_fail")).toHaveLength(1);
  });

  test("a Brief with Device ipad asks for 3:4 with an iPad mockup, delivers 2064x2752 Shots and records ipad", async () => {
    await userWithCredits("u_ipad", 2);
    vi.mocked(generateImage).mockReset();

    const outcome = await runGeneration({
      ...inputFor("u_ipad"),
      device: "ipad",
    });

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    const calls = vi.mocked(generateImage).mock.calls.map(([args]) => args);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.aspectRatio).toBe("3:4");
      expect(call.prompt).not.toContain("iPhone");
    }
    expect(shotPrompts()).toHaveLength(3);
    for (const prompt of shotPrompts()) {
      expect(prompt).toContain("iPad Pro");
    }
    expect(outcome.imageUrls).toHaveLength(4);
    for (const url of outcome.imageUrls) {
      expect(await shotSize(url)).toEqual({ width: 2064, height: 2752 });
    }
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.id, outcome.generationId));
    expect(gen?.device).toBe("ipad");
  });

  test("an iPad prompt keeps the safe-area margins but does not claim a crop, while iPhone does", async () => {
    await userWithCredits("u_safe", 4);

    vi.mocked(generateImage).mockReset();
    await runGeneration({ ...inputFor("u_safe"), device: "ipad" });
    const ipadPrompts = vi
      .mocked(generateImage)
      .mock.calls.map(([args]) => args.prompt);
    expect(ipadPrompts.length).toBeGreaterThan(0);
    for (const prompt of ipadPrompts) {
      expect(prompt).toContain("at least 10% empty padding");
      expect(prompt).not.toMatch(/cropped/i);
    }

    vi.mocked(generateImage).mockClear();
    await runGeneration(inputFor("u_safe"));
    for (const [args] of vi.mocked(generateImage).mock.calls) {
      expect(args.prompt).toContain("the final image is cropped");
    }
  });

  test("every prompt keeps device and platform names out of the Tagline", async () => {
    await userWithCredits("u_nodevice", 4);

    for (const device of ["ipad", "iphone"] as const) {
      vi.mocked(generateImage).mockReset();
      await runGeneration({
        ...inputFor("u_nodevice"),
        language: "es",
        device,
      });
      const prompts = vi
        .mocked(generateImage)
        .mock.calls.map(([args]) => args.prompt);
      expect(prompts.length).toBeGreaterThan(0);
      for (const prompt of prompts) {
        expect(prompt).toContain("leave device and platform names out");
      }
    }
  });

  test("a Brief with Device iphone asks for 9:16 with an iPhone mockup, delivers 1290x2796 Shots and records iphone", async () => {
    await userWithCredits("u_iphone", 2);
    vi.mocked(generateImage).mockReset();

    const outcome = await runGeneration(inputFor("u_iphone"));

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    const calls = vi.mocked(generateImage).mock.calls.map(([args]) => args);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.aspectRatio).toBe("9:16");
      expect(call.prompt).not.toContain("iPad");
    }
    expect(shotPrompts()).toHaveLength(3);
    for (const prompt of shotPrompts()) {
      expect(prompt).toContain("iPhone 16 Pro");
    }
    expect(outcome.imageUrls).toHaveLength(4);
    for (const url of outcome.imageUrls) {
      expect(await shotSize(url)).toEqual({ width: 1290, height: 2796 });
    }
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.id, outcome.generationId));
    expect(gen?.device).toBe("iphone");
  });

  test("an iPad Generation whose shot fails is refunded exactly once", async () => {
    await userWithCredits("u_ipad_fail", 2);
    vi.mocked(generateImage).mockRejectedValue(new Error("openrouter down"));

    const outcome = await runGeneration({
      ...inputFor("u_ipad_fail"),
      device: "ipad",
    });

    expect(outcome.kind).toBe("failed_and_refunded");
    expect(await creditsOf("u_ipad_fail")).toBe(2);
    expect(await refundsOf("u_ipad_fail")).toHaveLength(1);
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.userId, "u_ipad_fail"));
    expect(gen?.status).toBe("failed");
    expect(gen?.device).toBe("ipad");
  });

  test("when shots fail: balance restored, matched usage+refund pair, generation failed", async () => {
    await ensureUser({ userId: "u_fail", email: "u_fail@test" });
    await db.update(users).set({ credits: 5 }).where(eq(users.id, "u_fail"));

    vi.mocked(generateImage).mockRejectedValue(new Error("openrouter down"));

    const outcome = await runGeneration(inputFor("u_fail"));

    expect(outcome.kind).toBe("failed_and_refunded");

    const [u] = await db
      .select({ credits: users.credits })
      .from(users)
      .where(eq(users.id, "u_fail"));
    expect(u?.credits).toBe(5);

    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "u_fail"));
    const usage = txs.filter((t) => t.type === "usage");
    const refunds = txs.filter((t) => t.type === "refund");
    expect(usage).toHaveLength(1);
    expect(usage[0]?.amount).toBe(-1);
    expect(refunds).toHaveLength(1);
    expect(refunds[0]?.amount).toBe(1);

    const gens = await db
      .select()
      .from(generations)
      .where(eq(generations.userId, "u_fail"));
    expect(gens).toHaveLength(1);
    expect(gens[0]?.status).toBe("failed");
    expect(gens[0]?.failureReason).toBeTruthy();
  });

  test("returns user_not_ready when users row is missing; no rows written", async () => {
    const outcome = await runGeneration(inputFor("ghost"));

    expect(outcome.kind).toBe("user_not_ready");

    const gens = await db
      .select()
      .from(generations)
      .where(eq(generations.userId, "ghost"));
    expect(gens).toHaveLength(0);

    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "ghost"));
    expect(txs).toHaveLength(0);
  });

  test("rejects oversized screenshot before any debit", async () => {
    await ensureUser({ userId: "u_big", email: "u_big@test" });
    await db.update(users).set({ credits: 5 }).where(eq(users.id, "u_big"));

    const tooBig = makeFile("big.png", "image/png", 6 * 1024 * 1024);
    const outcome = await runGeneration({
      ...inputFor("u_big"),
      screenshots: [tooBig, makeFile(), makeFile()],
    });

    expect(outcome.kind).toBe("invalid_input");

    const [u] = await db
      .select({ credits: users.credits })
      .from(users)
      .where(eq(users.id, "u_big"));
    expect(u?.credits).toBe(5);

    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "u_big"));
    expect(txs).toHaveLength(0);
  });

  test("the Set leads with a Brand Hero made from the App Icon, in the Device's size", async () => {
    await userWithCredits("u_brand", 2);
    vi.mocked(generateImage).mockReset();

    const outcome = await runGeneration(inputFor("u_brand"));

    expect(outcome.kind).toBe("ok");
    if (outcome.kind !== "ok") return;
    const heroCalls = vi
      .mocked(generateImage)
      .mock.calls.map(([args]) => args)
      .filter((args) => args.prompt.includes("brand hero"));
    expect(heroCalls).toHaveLength(1);
    expect(heroCalls[0]?.referenceImages).toEqual([
      `data:image/png;base64,${ICON_PNG.toString("base64")}`,
    ]);
    expect(await shotSize(outcome.imageUrls[0] ?? "")).toEqual({
      width: 1290,
      height: 2796,
    });
  });

  test("a Generation whose Brand Hero fails is failed and refunded exactly once", async () => {
    await userWithCredits("u_brand_fail", 2);
    vi.mocked(generateImage).mockImplementation(async ({ prompt }) => {
      if (prompt.includes("brand hero")) throw new Error("down");
      return sharp({
        create: { width: 4, height: 4, channels: 3, background: "white" },
      })
        .png()
        .toBuffer()
        .then((b) => b.toString("base64"));
    });

    const outcome = await runGeneration(inputFor("u_brand_fail"));

    expect(outcome.kind).toBe("failed_and_refunded");
    expect(await creditsOf("u_brand_fail")).toBe(2);
    expect(await refundsOf("u_brand_fail")).toHaveLength(1);
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.userId, "u_brand_fail"));
    expect(gen?.status).toBe("failed");
  });

  test.each([
    ["a GIF", makeFile("icon.gif", "image/gif")],
    ["an oversized file", makeFile("icon.png", "image/png", 6 * 1024 * 1024)],
  ])("rejects %s as the App Icon before any debit", async (_label, icon) => {
    await userWithCredits("u_icon_bad", 5);

    const outcome = await runGeneration({
      ...inputFor("u_icon_bad"),
      appIcon: icon,
    });

    expect(outcome.kind).toBe("invalid_input");
    expect(await creditsOf("u_icon_bad")).toBe(5);
    const txs = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, "u_icon_bad"));
    expect(txs).toHaveLength(0);
  });

  test("rejects screenshot with disallowed MIME before any debit", async () => {
    await ensureUser({ userId: "u_mime", email: "u_mime@test" });
    await db.update(users).set({ credits: 5 }).where(eq(users.id, "u_mime"));

    const outcome = await runGeneration({
      ...inputFor("u_mime"),
      screenshots: [makeFile("bad.gif", "image/gif"), makeFile(), makeFile()],
    });

    expect(outcome.kind).toBe("invalid_input");

    const [u] = await db
      .select({ credits: users.credits })
      .from(users)
      .where(eq(users.id, "u_mime"));
    expect(u?.credits).toBe(5);
  });
});

async function userWithCredits(userId: string, credits: number) {
  await ensureUser({ userId, email: `${userId}@test` });
  await db.update(users).set({ credits }).where(eq(users.id, userId));
}

async function shotSize(dataUrl: string) {
  const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  const meta = await sharp(Buffer.from(b64, "base64")).metadata();
  return { width: meta.width, height: meta.height };
}

async function creditsOf(userId: string) {
  const [u] = await db
    .select({ credits: users.credits })
    .from(users)
    .where(eq(users.id, userId));
  return u?.credits;
}

async function refundsOf(userId: string) {
  const txs = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, userId));
  return txs.filter((t) => t.type === "refund");
}

async function abandonedGeneration(userId: string, minutesAgo: number) {
  const [row] = await db
    .insert(generations)
    .values({
      userId,
      appName: "Acme",
      stylePreset: "friendly",
      category: "productivity",
      status: "pending",
      createdAt: new Date(Date.now() - minutesAgo * 60_000),
    })
    .returning({ id: generations.id });
  await db.insert(transactions).values({ userId, type: "usage", amount: -1 });
  if (!row) throw new Error("Generation insert returned no row");
  return row.id;
}

describe("runGeneration on a Worker", () => {
  test("hands its whole run to the request, so a visitor hanging up does not cancel the Refund", async () => {
    await userWithCredits("u_alive", 1);
    vi.mocked(generateImage).mockImplementation(async () => {
      throw new Error("openrouter down");
    });
    vi.mocked(keepRequestAliveUntil).mockClear();

    const outcome = await runGeneration(inputFor("u_alive"));

    expect(vi.mocked(keepRequestAliveUntil)).toHaveBeenCalledTimes(1);
    const handedOver = vi.mocked(keepRequestAliveUntil).mock.calls[0]?.[0];
    await expect(handedOver).resolves.toEqual(outcome);
    expect(outcome.kind).toBe("failed_and_refunded");
    expect(await creditsOf("u_alive")).toBe(1);
  });
});

describe("refundAbandonedGenerations", () => {
  test("fails a Generation left pending past the cutoff and refunds its Credit, once", async () => {
    await userWithCredits("u_gone", 2);
    const generationId = await abandonedGeneration("u_gone", 11);

    expect(await refundAbandonedGenerations()).toBe(1);
    expect(await refundAbandonedGenerations()).toBe(0);

    expect(await creditsOf("u_gone")).toBe(3);
    const refunds = await refundsOf("u_gone");
    expect(refunds).toHaveLength(1);
    expect(refunds[0]?.amount).toBe(1);
    expect(refunds[0]?.metadata).toMatchObject({ generationId });
    const [gen] = await db
      .select()
      .from(generations)
      .where(eq(generations.id, generationId));
    expect(gen?.status).toBe("failed");
    expect(gen?.failureReason).toBeTruthy();
  });

  test("leaves a Generation that may still be running alone", async () => {
    await userWithCredits("u_running", 2);
    await abandonedGeneration("u_running", 2);

    expect(await refundAbandonedGenerations()).toBe(0);

    expect(await creditsOf("u_running")).toBe(2);
    expect(await refundsOf("u_running")).toHaveLength(0);
  });

  test("does not refund twice when the run's own failure comes after the sweep", async () => {
    await userWithCredits("u_race", 1);
    let failShots!: () => void;
    const shotsFail = new Promise<void>((r) => (failShots = r));
    vi.mocked(generateImage).mockImplementation(async () => {
      await shotsFail;
      throw new Error("openrouter down");
    });

    const run = runGeneration(inputFor("u_race"));
    await vi.waitFor(async () => expect(await creditsOf("u_race")).toBe(0));
    expect(
      await refundAbandonedGenerations(new Date(Date.now() + 60_000)),
    ).toBe(1);
    failShots();
    await run;

    expect(await creditsOf("u_race")).toBe(1);
    expect(await refundsOf("u_race")).toHaveLength(1);
  });
});
