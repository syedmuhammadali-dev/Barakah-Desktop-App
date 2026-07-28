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
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "../../backend/lib/db/src/schema";

if (!process.env.PGLITE_DATA_DIR) {
  throw new Error("PGLITE_DATA_DIR must be set for the desktop app's embedded database.");
}

export const pool = new PGlite(process.env.PGLITE_DATA_DIR);
export const db = drizzle({ client: pool, schema });

/**
 * Dev-only: exposes this PGlite instance over the real Postgres wire
 * protocol so a normal client (pgAdmin, psql, DBeaver) can connect and
 * browse the data. Only starts when ENABLE_DB_VIEWER=true — the Electron
 * main process sets this itself only for unpackaged (`npm start`) runs,
 * so real shop-owner installs never open this port. localhost-only.
 */
if (process.env.ENABLE_DB_VIEWER === "true") {
  const port = Number(process.env.DB_VIEWER_PORT ?? 5433);
  const socketServer = new PGLiteSocketServer({ db: pool, port, host: "127.0.0.1" });
  await socketServer.start();
  console.log(`[db-viewer] Connect pgAdmin/psql to localhost:${port} (any username/password, database "postgres") to browse the local database.`);
}

export * from "../../backend/lib/db/src/schema";
