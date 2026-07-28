import { defineConfig } from "drizzle-kit";

/**
 * Dev-time only: run `npm run generate` from this package's root whenever
 * the real backend schema (../backend/lib/db/src/schema) changes, to
 * (re)generate the SQL migrations applied to the embedded PGlite database
 * at desktop app startup (see db-shim/migrate.ts). PGlite has no live
 * connection for `drizzle-kit push`, so this generate-then-migrate flow
 * replaces that for the desktop build only — the real backend keeps using
 * `push` against Neon, unchanged.
 */
export default defineConfig({
  schema: "../backend/lib/db/src/schema/**/*.ts",
  dialect: "postgresql",
  out: "./db-shim/migrations",
});
