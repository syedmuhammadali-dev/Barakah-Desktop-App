import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import esbuildPluginPino from "esbuild-plugin-pino";
import { rm, cp, readFile } from "node:fs/promises";

// Some esbuild plugins (e.g. 'esbuild-plugin-pino') use `require` internally.
globalThis.require = createRequire(import.meta.url);

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const backendDir = path.resolve(repoRoot, "backend");

async function buildAll() {
  const outDir = path.resolve(here, "backend-dist");
  await rm(outDir, { recursive: true, force: true });

  // Bundle the REAL backend's entrypoints. The desktop app now uses the same
  // Neon-backed database package as the web backend, so the old PGlite shim is
  // no longer part of the runtime build path.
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

  await copyBackendRuntimeDeps(outDir);
}

/**
 * The bundled backend still resolves a few packages at runtime rather than
 * having them inlined: the backend's app.ts loads helmet/pino-http through
 * createRequire, which esbuild leaves as a real require. Since backend-dist/
 * ships outside the asar, it needs its own node_modules for those to resolve.
 *
 * These are copied from this package's already-installed node_modules
 * rather than running `npm install` inside backend-dist — npm treats a
 * nested install as belonging to the parent project and prunes the
 * parent's node_modules, which silently destroys the build environment.
 */
async function copyBackendRuntimeDeps(outDir) {
  const moduleRoots = [
    path.resolve(here, "node_modules"),
    path.resolve(backendDir, "node_modules"),
  ];
  const targetModules = path.resolve(outDir, "node_modules");
  const roots = [
    "@neondatabase/serverless",
    "helmet",
    "pino-http",
  ];

  const copied = new Set();

  async function copyPackage(name) {
    if (copied.has(name)) return;
    let source = "";
    for (const moduleRoot of moduleRoots) {
      const candidate = path.resolve(moduleRoot, name);
      try {
        await readFile(path.resolve(candidate, "package.json"), "utf8");
        source = candidate;
        break;
      } catch {
        // Try the next module root.
      }
    }
    if (!source) {
      return;
    }

    let manifest;
    try {
      manifest = JSON.parse(
        await readFile(path.resolve(source, "package.json"), "utf8"),
      );
    } catch {
      // Not installed at the top level (or is a built-in) — nothing to copy.
      return;
    }
    copied.add(name);
    await cp(source, path.resolve(targetModules, name), { recursive: true });

    // Follow runtime deps only; devDependencies are irrelevant at runtime.
    for (const dep of Object.keys(manifest.dependencies ?? {})) {
      await copyPackage(dep);
    }
  }

  await rm(targetModules, { recursive: true, force: true });
  for (const name of roots) {
    await copyPackage(name);
  }

  console.log(
    `Copied ${copied.size} runtime packages into backend-dist/node_modules`,
  );
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
