/**
 * Applies the checked-in SQL migrations (generated via `npm run generate`)
 * to the embedded PGlite database. Called once from the Electron main
 * process before the bundled backend starts serving requests.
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
