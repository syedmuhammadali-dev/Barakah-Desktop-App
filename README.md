# Barakah Desktop App

A desktop shell (Electron) that runs the real Barakah frontend and backend fully offline on a shop owner's own PC, backed by an embedded PGlite database (WASM Postgres, no separate database install required). The installer is fully self-contained — it does not depend on this repo being present on the machine it's installed on.

## How it works

- The **real** `backend/` and `frontend/` projects are never modified for their own deployments. This package only _adds_ a build step and an Electron shell around them.
- `db-shim/index.ts` is a drop-in replacement for `@barakah/db`, backed by PGlite instead of Neon. It reuses the real schema definitions from `backend/lib/db/src/schema` unchanged (they're plain Drizzle table definitions with no Neon-specific code).
- `build.mjs` bundles the real backend's entrypoints (`backend/src/index.ts`, `backend/src/app.ts`) with esbuild, aliasing `@barakah/db` to `db-shim/index.ts` **for this build only**, and copies the runtime packages the bundle still resolves at import time (pglite's WASM, helmet/pino-http via `createRequire`) into `backend-dist/node_modules` — the deployed web backend keeps using the real `@barakah/db` package against Neon, completely untouched.
- `build-frontend.mjs` builds the real frontend with Next.js's `output: "standalone"` mode (opt-in via the `BUILD_STANDALONE` env var frontend/next.config.mjs reads — unset for the normal web deploy, so that build is unaffected) and copies the resulting self-contained server, its static assets, and `public/` into `frontend-standalone/`.
- `electron/main.js` runs the PGlite migrations, spawns the bundled backend and the bundled frontend server as local child processes on `localhost:3002`/`localhost:3000`, and opens a window pointed at the frontend. Both are shipped as `extraResources` (outside the asar archive) with `asar: false`, since they're launched as real Node processes reading real files, not loaded through Electron's module system.

## One-time setup

```bash
cd barakah-desktop-app
npm install

# Generate SQL migrations from the real backend schema (only needs
# re-running when backend/lib/db/src/schema changes)
npm run generate
```

## Build + run (development)

```bash
cd barakah-desktop-app
npm run build   # builds backend-dist/ and frontend-standalone/
npm start
```

`npm run build` runs `build:backend` and `build:frontend` in sequence (each can also be run on its own). On first launch, migrations create the schema in a PGlite data directory under Electron's per-user app-data folder (`app.getPath("userData")/db`) — this is where all local shop data lives, persisted across restarts.

### Diagnosing a startup failure

Windows GUI apps have no attached console, so `console.log` alone is invisible once packaged. `electron/main.js` mirrors its own startup log (migrations, backend/frontend spawn, any uncaught error) to `<userData>/barakah.log` — check that file first if the window never opens.

## Browsing the local database with pgAdmin

`npm start` (unpackaged dev runs only — never in a real installed build) also opens a small Postgres wire-protocol socket on the same PGlite instance, so you can inspect the data with a normal Postgres client:

1. Run `npm start` as usual and watch the console (or `barakah.log`) for `[db-viewer] Dev build — connect pgAdmin/psql to localhost:5433 ...`.
2. In pgAdmin: **Add New Server** → any name → Connection tab: Host `localhost`, Port `5433`, Database `postgres`, username/password can be anything (the socket doesn't enforce auth — it's localhost-only and dev-only by design).
3. You'll see all the real tables (`products`, `sales`, `users`, etc.) with live data from whatever the app is currently doing.

Only one process can hold the PGlite data directory open at a time — this works because the socket server runs *inside* the same backend process that already owns the database (via `db-shim/index.ts`), not as a separate script. Don't try to point a second standalone script at the same data directory while the app is running.

This socket is controlled by `ENABLE_DB_VIEWER`/`DB_VIEWER_PORT` env vars, which `electron/main.js` only sets when `!app.isPackaged` — a real shop owner's installed app never opens this port.

## Packaging an installer

```bash
npm run dist
```

Runs `npm run build` first, then packages a Windows NSIS installer (`dist/Barakah Setup <version>.exe`) via `electron-builder` — this is the single file you hand to someone else; it needs nothing else from this repo. `npm run release` does the same and publishes it to this repo's GitHub Releases (needs a `GH_TOKEN` env var with `repo` scope), which is what the built-in auto-updater checks against on every launch of a packaged build.

## Known limitations of this first milestone

- Windows-only packaging target for now; no code signing (electron-builder's Windows build otherwise tries to download Apple's winCodeSign tooling, which fails to extract without elevated symlink permissions — avoided here via `CSC_IDENTITY_AUTO_DISCOVERY=false`).
- No cloud backup/sync — data lives only on the local machine. Losing the PC means losing the data; treat this as a fast-follow, not a limitation to ignore long-term for real shop use.
