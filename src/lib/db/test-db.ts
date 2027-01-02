import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "./schema";

export async function dumpMigratedDatabase() {
  const client = new PGlite();

  const dir = join(process.cwd(), "drizzle");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const f of files) {
    const sql = readFileSync(join(dir, f), "utf-8");
    const statements = sql.split(/--> statement-breakpoint/);
    for (const stmt of statements) {
      const trimmed = stmt.trim();
      if (trimmed) await client.exec(trimmed);
    }
  }

  const dump = await client.dumpDataDir("none");
  await client.close();
  return dump;
}

export function openTestDb(migratedDatabase: Blob) {
  const client = new PGlite({ loadDataDir: migratedDatabase });
  return { db: drizzle(client, { schema }), client };
}
