import { app, BrowserWindow, dialog } from "electron";
import { autoUpdater } from "electron-updater";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(here, "..");
const repoRoot = path.resolve(desktopRoot, "..");
const frontendDir = path.resolve(repoRoot, "frontend");
const backendDist = path.resolve(desktopRoot, "backend-dist");

const BACKEND_PORT = 3002;
const FRONTEND_PORT = 3000;
const DB_VIEWER_PORT = 5433;

let backendProcess = null;
let frontendProcess = null;

function waitForPort(port, timeoutMs = 30000) {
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
  // The frontend must already be built for production first
  // (see barakah-desktop-app/README.md) — this just runs `next start`.
  const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
  frontendProcess = spawn(
    npxCmd,
    ["next", "start", "-p", String(FRONTEND_PORT)],
    {
      cwd: frontendDir,
      env: {
        ...process.env,
        NEXT_PUBLIC_API_TARGET: `http://127.0.0.1:${BACKEND_PORT}`,
      },
      stdio: "inherit",
      shell: process.platform === "win32",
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

  autoUpdater.on("update-downloaded", (info) => {
    dialog
      .showMessageBox({
        type: "info",
        title: "Update ready",
        message: `A new version (${info.version}) has been downloaded.`,
        detail: "It will be installed the next time you close Barakah, or you can restart now.",
        buttons: ["Restart now", "Later"],
        defaultId: 0,
      })
      .then(({ response }) => {
        if (response === 0) {
          autoUpdater.quitAndInstall();
        }
      });
  });

  autoUpdater.on("error", (err) => {
    console.error("[auto-updater] error:", err);
  });

  autoUpdater.checkForUpdates().catch((err) => {
    console.error("[auto-updater] check failed:", err);
  });
}

async function createWindow() {
  const dataDir = path.join(app.getPath("userData"), "db");

  console.log("Running database migrations...");
  await runMigrations(dataDir);

  console.log("Starting backend...");
  startBackend(dataDir);
  await waitForPort(BACKEND_PORT);
  if (!app.isPackaged) {
    console.log(
      `[db-viewer] Dev build — connect pgAdmin/psql to localhost:${DB_VIEWER_PORT} (any username/password, database "postgres") to browse local data.`,
    );
  }

  console.log("Starting frontend...");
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
    console.error("Failed to start Barakah desktop app:", err);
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
