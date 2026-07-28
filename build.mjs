import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import esbuildPluginPino from "esbuild-plugin-pino";
import { rm, cp } from "node:fs/promises";

// Some esbuild plugins (e.g. 'esbuild-plugin-pino') use `require` internally.
globalThis.require = createRequire(import.meta.url);

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const backendDir = path.resolve(repoRoot, "backend");

async function buildAll() {
  const outDir = path.resolve(here, "backend-dist");
  await rm(outDir, { recursive: true, force: true });

  // Bundle the REAL backend's entrypoints unmodified, except "@barakah/db"
  // is aliased to our local PGlite-backed shim for this build only — the
  // backend/ source tree and its own build are never touched.
  await esbuild({
    entryPoints: [
      path.resolve(backendDir, "src/index.ts"),
      path.resolve(backendDir, "src/app.ts"),
    ],
    platform: "node",
    bundle: true,
    format: "esm",
    outdir: outDir,
    outExtension: { ".js": ".mjs" },
    logLevel: "info",
    alias: {
      "@barakah/db": path.resolve(here, "db-shim/index.ts"),
    },
    // Same "don't try to bundle native/optional deps" list as backend/build.mjs,
    // plus the packages this desktop build introduces.
    external: [
      "*.node",
      "sharp",
      "better-sqlite3",
      "sqlite3",
      "canvas",
      "bcrypt",
      "argon2",
      "fsevents",
      "re2",
      "farmhash",
      "xxhash-addon",
      "bufferutil",
      "utf-8-validate",
      "ssh2",
      "cpu-features",
      "dtrace-provider",
      "isolated-vm",
      "lightningcss",
      "pg-native",
      "oracledb",
      "mongodb-client-encryption",
      "nodemailer",
      "handlebars",
      "knex",
      "typeorm",
      "protobufjs",
      "onnxruntime-node",
      "@prisma/client",
      "@aws-sdk/*",
      "@azure/*",
      "@opentelemetry/*",
      "@google-cloud/*",
      "firebase-admin",
      "mysql2",
      "electron",
      "@electric-sql/pglite",
      "@electric-sql/pglite-socket",
    ],
    sourcemap: "linked",
    plugins: [esbuildPluginPino({ transports: ["pino-pretty"] })],
    banner: {
      js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';

globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
    `,
    },
  });

  // Bundle the migration runner used by the Electron main process.
  await esbuild({
    entryPoints: [path.resolve(here, "db-shim/migrate.ts")],
    platform: "node",
    bundle: true,
    format: "esm",
    outdir: outDir,
    outExtension: { ".js": ".mjs" },
    logLevel: "info",
    external: ["@electric-sql/pglite"],
    sourcemap: "linked",
  });

  // migrate() reads the SQL files off disk at runtime, so they need to sit
  // next to the bundled migrate.mjs, not just be bundled as source strings.
  await cp(path.resolve(here, "db-shim/migrations"), path.resolve(outDir, "migrations"), {
    recursive: true,
  });
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
