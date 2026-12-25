import { readFileSync } from "node:fs";
import { afterEach, inject, vi } from "vitest";
import { openTestDb } from "./src/lib/db/test-db";
import * as schema from "./src/lib/db/schema";

process.env.STRIPE_PRICE_STARTER ??= "price_test_starter";
process.env.STRIPE_PRICE_GROWTH ??= "price_test_growth";
process.env.STRIPE_PRICE_STUDIO ??= "price_test_studio";

delete process.env.CLERK_SECRET_KEY;

let migratedDatabase: Blob | undefined;
let current: ReturnType<typeof openTestDb> | undefined;

function currentDb() {
  migratedDatabase ??= new Blob([readFileSync(inject("migratedDatabasePath"))]);
  current ??= openTestDb(migratedDatabase);
  return current.db;
}

vi.mock("@/lib/db", () => ({
  get db() {
    return currentDb();
  },
  schema,
  keepRequestAliveUntil: vi.fn(),
}));

const ONE_PX_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

vi.mock("@/lib/openrouter", () => ({
  generateImage: vi.fn(async () => ONE_PX_PNG_B64),
}));

afterEach(async () => {
  const used = current;
  current = undefined;
  await used?.client.close();
});
