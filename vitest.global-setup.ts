import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { dumpMigratedDatabase } from "./src/lib/db/test-db";

declare module "vitest" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest reads this by merging it into its own interface
  export interface ProvidedContext {
    migratedDatabasePath: string;
  }
}

export async function setup(project: TestProject) {
  const dir = mkdtempSync(join(tmpdir(), "shotstudio-test-db-"));
  const path = join(dir, "migrated.tar");
  const dump = await dumpMigratedDatabase();
  writeFileSync(path, Buffer.from(await dump.arrayBuffer()));
  project.provide("migratedDatabasePath", path);

  return () => rmSync(dir, { recursive: true, force: true });
}
