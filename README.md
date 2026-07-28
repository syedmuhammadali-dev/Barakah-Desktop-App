# Barakah Desktop App

A desktop shell (Electron) that runs the real Barakah frontend and backend fully offline on a shop owner's own PC, backed by an embedded PGlite database (WASM Postgres, no separate database install required).

## How it works

- The **real** `backend/` and `frontend/` projects are never modified. This package only _adds_ a build step and an Electron shell around them.
- `db-shim/index.ts` is a drop-in replacement for `@barakah/db`, backed by PGlite instead of Neon. It reuses the real schema definitions from `backend/lib/db/src/schema` unchanged (they're plain Drizzle table definitions with no Neon-specific code).
- `build.mjs` bundles the real backend's entrypoints (`backend/src/index.ts`, `backend/src/app.ts`) with esbuild, aliasing `@barakah/db` to `db-shim/index.ts` **for this build only** — the deployed web backend keeps using the real `@barakah/db` package against Neon, completely untouched.
- `electron/main.js` runs the PGlite migrations, spawns the bundled backend and the built frontend as local child processes on `localhost:3002`/`localhost:3000`, and opens a window pointed at the frontend.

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
# 1. Bundle the backend for the desktop app
cd barakah-desktop-app
npm run build:backend

# 2. Build the frontend for production, pointed at the local backend port
cd ../frontend
npm install   # if not already done
NEXT_PUBLIC_API_TARGET=http://127.0.0.1:3002 npm run build

# 3. Launch the Electron shell
cd ../barakah-desktop-app
npm start
```

On first launch, migrations create the schema in a PGlite data directory under Electron's per-user app-data folder (`app.getPath("userData")/db`) — this is where all local shop data lives, persisted across restarts.

## Browsing the local database with pgAdmin

`npm start` (unpackaged dev runs only — never in a real installed build) also opens a small Postgres wire-protocol socket on the same PGlite instance, so you can inspect the data with a normal Postgres client:

1. Run `npm start` as usual and watch the console for `[db-viewer] Dev build — connect pgAdmin/psql to localhost:5433 ...`.
2. In pgAdmin: **Add New Server** → any name → Connection tab: Host `localhost`, Port `5433`, Database `postgres`, username/password can be anything (the socket doesn't enforce auth — it's localhost-only and dev-only by design).
3. You'll see all the real tables (`products`, `sales`, `users`, etc.) with live data from whatever the app is currently doing.

Only one process can hold the PGlite data directory open at a time — this works because the socket server runs *inside* the same backend process that already owns the database (via `db-shim/index.ts`), not as a separate script. Don't try to point a second standalone script at the same data directory while the app is running.

This socket is controlled by `ENABLE_DB_VIEWER`/`DB_VIEWER_PORT` env vars, which `electron/main.js` only sets when `!app.isPackaged` — a real shop owner's installed app never opens this port.

## Packaging an installer

```bash
npm run dist
```

Produces a Windows NSIS installer via `electron-builder` (see the `build` field in `package.json`).

## Known limitations of this first milestone

- Frontend/backend must be built manually before packaging (steps 1–2 above) — not yet wired into `npm run dist` automatically.
- Windows-only packaging target for now; no auto-update, no code signing.
- No cloud backup/sync — data lives only on the local machine. Losing the PC means losing the data; treat this as a fast-follow, not a limitation to ignore long-term for real shop use.
