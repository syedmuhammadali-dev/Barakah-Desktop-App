/**
 * Regenerates build/icon.ico from the frontend's favicon.svg (the amber "B"
 * mark). electron-builder picks up build/icon.ico for the Windows target by
 * convention — see package.json's "build.win.icon".
 *
 * Uses the ../frontend workspace's own "sharp" dependency rather than
 * requiring desktop-app to carry that native dependency itself, since this
 * script is a one-off dev utility, not part of the packaged app.
 *
 * Run with: node scripts/make-icon.mjs
 */
import { createRequire } from "node:module";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(here, "../../frontend");
const svgPath = path.resolve(frontendDir, "public/favicon.svg");
const outDir = path.resolve(here, "../build");
const outPath = path.join(outDir, "icon.ico");

const require = createRequire(path.join(frontendDir, "package.json"));
const sharp = require("sharp");

const sizes = [16, 24, 32, 48, 64, 128, 256];

async function main() {
  await mkdir(outDir, { recursive: true });
  const pngBuffers = await Promise.all(
    sizes.map((size) =>
      sharp(svgPath, { density: 384 }).resize(size, size).png().toBuffer(),
    ),
  );

  // Minimal, valid ICO container: PNG-compressed entries (supported since
  // Windows Vista) — no need to hand-roll raw BMP/DIB pixel data.
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * sizes.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(sizes.length, 4); // image count

  const entries = [];
  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i];
    const png = pngBuffers[i];
    const entry = Buffer.alloc(entrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 = 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height (0 = 256)
    entry.writeUInt8(0, 2); // color count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8); // size of image data
    entry.writeUInt32LE(offset, 12); // offset of image data
    entries.push(entry);
    offset += png.length;
  }

  const ico = Buffer.concat([header, ...entries, ...pngBuffers]);
  await writeFile(outPath, ico);
  console.log(`Wrote ${outPath} (${ico.length} bytes, ${sizes.length} sizes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
