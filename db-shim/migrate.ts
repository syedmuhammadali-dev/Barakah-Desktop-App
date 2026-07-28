/**
 * Applies the checked-in SQL migrations (generated via `npm run generate`)
 * to the embedded PGlite database.
 *
 * Run as a CLI (`node migrate.mjs <dataDir>`) from a plain `node` child
 * process spawned by electron/main.js — NOT imported directly inside
 * Electron's main process. PGlite's WASM engine can fail to initialize
 * under Electron's patched main-process Node runtime even though it works
 * fine under a real, unpatched `node`, so this always runs out-of-process.
 */
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.resolve(here, "migrations");

export async function runMigrations(dataDir: string): Promise<void> {
  const client = new PGlite(dataDir);
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder });
  await client.close();
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const dataDir = process.argv[2];
  if (!dataDir) {
    console.error("Usage: node migrate.mjs <dataDir>");
    process.exit(1);
  }
  runMigrations(dataDir)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
