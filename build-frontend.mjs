/**
 * Builds the real frontend in Next.js "standalone" mode and copies the
 * resulting self-contained server into ./frontend-standalone, so the
 * packaged desktop app carries its own copy of the UI instead of pointing
 * at the sibling ../frontend dev checkout (which won't exist on a user's
 * machine).
 *
 * The frontend source itself is never modified — standalone output is
 * opt-in via the BUILD_STANDALONE env var that next.config.mjs reads, so
 * the normal web deployment is unaffected.
 */
import { spawnSync } from "node:child_process";
import { cp, rm, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const frontendDir = path.resolve(repoRoot, "frontend");
const outDir = path.resolve(here, "frontend-standalone");

const BACKEND_PORT = 3002;

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  console.log("Building frontend in standalone mode...");
  // On Windows, npm is actually npm.cmd, so spawning it needs shell:true to
  // resolve — but passing a separate args array together with shell:true
  // triggers Node's DEP0190 warning (args aren't escaped, just concatenated).
  // The args here are fixed string literals we wrote ourselves, not
  // untrusted input, so there's nothing to escape — passing the whole
  // command as one string sidesteps the warning without changing behavior.
  const result = spawnSync("npm run build", {
    cwd: frontendDir,
    env: {
      ...process.env,
      BUILD_STANDALONE: "true",
      // Baked into the client bundle; the desktop backend always listens here.
      NEXT_PUBLIC_API_TARGET: `http://127.0.0.1:${BACKEND_PORT}`,
    },
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  if (result.status !== 0) {
    throw new Error(`Frontend build failed with exit code ${result.status}`);
  }

  const standaloneDir = path.resolve(frontendDir, ".next/standalone");
  if (!(await exists(standaloneDir))) {
    throw new Error(
      `Expected standalone output at ${standaloneDir} but it does not exist. ` +
        "Check that next.config.mjs honours BUILD_STANDALONE.",
    );
  }

  console.log("Copying standalone server into frontend-standalone/...");
  await rm(outDir, { recursive: true, force: true });
  await cp(standaloneDir, outDir, { recursive: true });

  // Next's standalone output deliberately excludes these two, and expects
  // them to be placed alongside it — without them the app renders unstyled
  // and every static asset 404s.
  await cp(
    path.resolve(frontendDir, ".next/static"),
    path.resolve(outDir, ".next/static"),
    { recursive: true },
  );

  const publicDir = path.resolve(frontendDir, "public");
  if (await exists(publicDir)) {
    await cp(publicDir, path.resolve(outDir, "public"), { recursive: true });
  }

  console.log("Frontend bundled into frontend-standalone/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
