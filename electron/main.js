import { app, BrowserWindow, dialog } from "electron";
// electron-updater is CommonJS; a named ESM import of it throws at load
// time ("Named export 'autoUpdater' not found"), which crashes the main
// process before any of this file runs. Import the default and destructure.
import electronUpdater from "electron-updater";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { autoUpdater } = electronUpdater;

// Windows GUI builds have no attached console, so anything written to
// stdout is lost. Mirror it to a file next to the user's data instead —
// this is the only way to diagnose a failed startup on a user's machine.
const logFile = path.join(app.getPath("userData"), "barakah.log");
function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.join(" ")}\n`;
  try {
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.appendFileSync(logFile, line);
  } catch {
    // Logging must never take the app down.
  }
  console.log(...parts);
}

process.on("uncaughtException", (err) => {
  log("UNCAUGHT:", err?.stack || String(err));
});
process.on("unhandledRejection", (err) => {
  log("UNHANDLED REJECTION:", err?.stack || String(err));
});

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(here, "..");

// backend-dist/ and frontend-standalone/ ship as extraResources — outside
// the asar archive, because both are spawned as real Node child processes
// and plain Node cannot read files from inside an asar. Each carries its
// own node_modules so its runtime requires resolve without the app's.
const resourceRoot = app.isPackaged ? process.resourcesPath : desktopRoot;
const backendDist = path.resolve(resourceRoot, "backend-dist");
const frontendDir = path.resolve(resourceRoot, "frontend-standalone");

const BACKEND_PORT = 3002;
const FRONTEND_PORT = 3000;
const DB_VIEWER_PORT = 5433;

let backendProcess = null;
let frontendProcess = null;

function waitForPort(port, timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    (function attempt() {
      const socket = net.connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) {
          reject(new Error(`Timed out waiting for port ${port}`));
          return;
        }
        setTimeout(attempt, 300);
      });
    })();
  });
}

function runMigrations(dataDir) {
  // Run in a real, unpatched `node` process — PGlite's WASM engine can
  // fail to initialize inside Electron's patched main-process Node even
  // though it works fine under plain `node` (which is how the spawned
  // backend below also runs it, successfully).
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.resolve(backendDist, "migrate.mjs"), dataDir],
      { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, stdio: "inherit" },
    );
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Migration process exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

function startBackend(dataDir) {
  backendProcess = spawn(
    process.execPath,
    [path.resolve(backendDist, "index.mjs")],
    {
      env: {
        ...process.env,
        // Run the electron.exe binary as plain Node, not as Electron.
        ELECTRON_RUN_AS_NODE: "1",
        // Keeps pino on its plain (non-pretty) transport — the pretty
        // transport needs a thread-stream worker file this bundle doesn't
        // ship, and the real deployed backend avoids it the same way.
        NODE_ENV: "production",
        PORT: String(BACKEND_PORT),
        PGLITE_DATA_DIR: dataDir,
        AUTH_MODE: "local",
        LOCAL_AUTH_EMAIL: process.env.LOCAL_AUTH_EMAIL ?? "owner@barakah.local",
        LOCAL_AUTH_PASSWORD: process.env.LOCAL_AUTH_PASSWORD ?? "barakah-local",
        LOCAL_AUTH_FIRST_NAME:
          process.env.LOCAL_AUTH_FIRST_NAME ?? "Shop Owner",
        CORS_ORIGIN: `http://localhost:${FRONTEND_PORT}`,
        // Only expose the DB-browsing socket on unpackaged (`npm start`)
        // dev runs — never in a real installed build, so a shop owner's
        // data is never reachable this way.
        ENABLE_DB_VIEWER: String(!app.isPackaged),
        DB_VIEWER_PORT: String(DB_VIEWER_PORT),
      },
      stdio: "inherit",
    },
  );
}

function startFrontend() {
  // Runs the self-contained Next.js standalone server bundled into this
  // app (see build-frontend.mjs) — no dependency on a sibling ../frontend
  // checkout or on npx/next being installed on the user's machine.
  frontendProcess = spawn(
    process.execPath,
    [path.resolve(frontendDir, "server.js")],
    {
      cwd: frontendDir,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        NODE_ENV: "production",
        PORT: String(FRONTEND_PORT),
        HOSTNAME: "127.0.0.1",
        NEXT_PUBLIC_API_TARGET: `http://127.0.0.1:${BACKEND_PORT}`,
      },
      stdio: "inherit",
    },
  );
}

function stopChildProcesses() {
  backendProcess?.kill();
  frontendProcess?.kill();
}

function setupAutoUpdater() {
  // Nothing to check against in dev — GitHub Releases only exist once a
  // packaged build has actually been published there.
  if (!app.isPackaged) {
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  // Without this, electron-updater surfaces its own error dialogs.
  autoUpdater.logger = { info: log, warn: log, error: log, debug: () => {} };

  autoUpdater.on("update-downloaded", (info) => {
    dialog
      .showMessageBox({
        type: "info",
        title: "Update ready",
        message: `A new version (${info.version}) has been downloaded.`,
        detail:
          "It will be installed the next time you close Barakah, or you can restart now.",
        buttons: ["Restart now", "Later"],
        defaultId: 0,
      })
      .then(({ response }) => {
        if (response === 0) {
          autoUpdater.quitAndInstall();
        }
      });
  });

  // Update checks are a background nicety — a shop owner must never see a
  // failure from them. They legitimately fail whenever no GitHub Release
  // has been published yet, or the machine is offline (which is the normal
  // case for this app), so these are logged and otherwise ignored.
  autoUpdater.on("error", (err) => {
    log("[auto-updater] error:", err?.message || String(err));
  });

  autoUpdater.checkForUpdates().catch((err) => {
    log("[auto-updater] check failed:", err?.message || String(err));
  });
}

async function createWindow() {
  const dataDir = path.join(app.getPath("userData"), "db");

  log("Running database migrations...");
  await runMigrations(dataDir);

  log("Starting backend...");
  startBackend(dataDir);
  await waitForPort(BACKEND_PORT);
  if (!app.isPackaged) {
    console.log(
      `[db-viewer] Dev build — connect pgAdmin/psql to localhost:${DB_VIEWER_PORT} (any username/password, database "postgres") to browse local data.`,
    );
  }

  log("Starting frontend...");
  startFrontend();
  await waitForPort(FRONTEND_PORT);

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Barakah",
  });
  win.loadURL(`http://localhost:${FRONTEND_PORT}`);

  setupAutoUpdater();
}

app.whenReady().then(() => {
  createWindow().catch((err) => {
    log("Failed to start Barakah desktop app:", err?.stack || String(err));
    // If startup failed before a window ever opened, "window-all-closed"
    // never fires, so the spawned backend/frontend would otherwise be
    // orphaned — stop them explicitly here too.
    stopChildProcesses();
    app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  stopChildProcesses();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", stopChildProcesses);
