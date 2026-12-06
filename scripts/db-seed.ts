import { eq } from "drizzle-orm";
import { debit, grant, refund } from "@/lib/credits";
import { db } from "@/lib/db";
import { generations, users } from "@/lib/db/schema";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

const BUYER = "seed_user_buyer";
const EMPTY = "seed_user_empty";

const seedUsers = [
  {
    id: BUYER,
    email: "buyer@example.com",
    stripeCustomerId: "cus_seed_buyer",
    createdAt: new Date("2026-01-01T10:00:00Z"),
  },
  {
    id: EMPTY,
    email: "empty@example.com",
    stripeCustomerId: null,
    createdAt: new Date("2026-01-02T10:00:00Z"),
  },
];

type SeedGeneration = Omit<typeof generations.$inferInsert, "userId"> & {
  id: string;
};

const seedGenerations: SeedGeneration[] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    appName: "Seed Notes",
    stylePreset: "friendly",
    category: "productivity",
    language: "en",
    device: "iphone",
    status: "complete",
    createdAt: new Date("2026-01-01T11:00:00Z"),
    completedAt: new Date("2026-01-01T11:01:00Z"),
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    appName: "Seed Notes",
    stylePreset: "bold",
    category: "productivity",
    language: "el",
    device: "ipad",
    status: "failed",
    failureReason: "Seed: image model returned no image",
    createdAt: new Date("2026-01-01T12:00:00Z"),
    completedAt: new Date("2026-01-01T12:01:00Z"),
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    appName: "Seed Notes",
    stylePreset: "minimal",
    category: "productivity",
    language: "de",
    device: "iphone",
    status: "pending",
    createdAt: new Date("2026-01-01T13:00:00Z"),
  },
];

function assertLocalDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Set DATABASE_URL to the local database (see .env.example).",
    );
  }
  const host = new URL(url).hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `Refusing to seed ${host}: db:seed only runs against localhost or 127.0.0.1.`,
    );
  }
}

async function seedGeneration(generation: SeedGeneration) {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: generations.id })
      .from(generations)
      .where(eq(generations.id, generation.id));
    if (existing) return;

    await debit({
      userId: BUYER,
      metadata: { reason: "generation" },
      within: tx,
    });
    await tx.insert(generations).values({ ...generation, userId: BUYER });
    if (generation.status === "failed") {
      await refund({
        userId: BUYER,
        credits: 1,
        metadata: { reason: "generation_failed", generationId: generation.id },
        within: tx,
      });
    }
  });
}

async function main() {
  assertLocalDatabase();

  for (const user of seedUsers) {
    await db
      .insert(users)
      .values({ ...user, credits: 0 })
      .onConflictDoUpdate({ target: users.id, set: user });
  }

  await grant({
    userId: BUYER,
    credits: 10,
    stripePaymentId: "cs_test_seed_purchase",
  });

  for (const generation of seedGenerations) {
    await seedGeneration(generation);
  }

  console.log(
    `Seeded ${seedUsers.length} users and ${seedGenerations.length} generations through the Credit Ledger.`,
  );
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error("db seed failed:", err);
    process.exit(1);
  },
);
