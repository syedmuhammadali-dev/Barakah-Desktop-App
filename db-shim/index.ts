/**
 * Desktop-only replacement for `@barakah/db`, backed by an embedded PGlite
 * database instead of Neon. This file is never used by the real backend —
 * it is swapped in only when the desktop app bundles its own copy of the
 * backend (see ../build.mjs, which aliases "@barakah/db" to this file for
 * that build only). The actual `backend/lib/db` package is untouched.
 *
 * The table/schema definitions themselves are plain Drizzle `pgTable`
 * definitions with no Neon-specific code, so they're reused as-is from the
 * real package — only the driver/connection differs here.
 */
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "../../backend/lib/db/src/schema";

if (!process.env.PGLITE_DATA_DIR) {
  throw new Error("PGLITE_DATA_DIR must be set for the desktop app's embedded database.");
}

export const pool = new PGlite(process.env.PGLITE_DATA_DIR);
export const db = drizzle({ client: pool, schema });

export * from "../../backend/lib/db/src/schema";
