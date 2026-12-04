// Farlight Survey — make.fun hand-in program (Node 22+, stdlib only).
//
// Copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, or /output) and writes /output/dossier.json with the
// kit's buildDossier from vendor/makefun-game.ts.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts   # then open http://localhost:8080

import { cp, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

// The scorer's caps: text <= 160 KiB, at most 4 screenshots of <= 256 KiB
// each, game/ <= 993 files and 48 MiB, paths <= 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

async function exists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

// List every concrete problem in the output tree so a refusal says what is
// wrong instead of failing silently.
async function findProblems(out: string): Promise<string[]> {
  const problems: string[] = [];
  const gameDir = join(out, "game");
  if (!(await exists(gameDir))) return ["game/ is missing from the output directory."];
  const indexHtml = join(gameDir, "index.html");
  if (!(await exists(indexHtml))) {
    problems.push("game/index.html is missing — the entrypoint is required.");
  } else if ((await stat(indexHtml)).size > INDEX_HTML_MAX_BYTES) {
    problems.push(`game/index.html is over the ${INDEX_HTML_MAX_BYTES}-byte cap.`);
  }
  let files = 0;
  let bytes = 0;
  const walk = async (dir: string, rel: string): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${e.name}` : e.name;
      const child = join(dir, e.name);
      if (e.isDirectory()) await walk(child, childRel);
      else if (e.isFile()) {
        files += 1;
        bytes += (await stat(child)).size;
        if (Buffer.byteLength(childRel, "utf8") > GAME_PATH_MAX_BYTES) {
          problems.push(`game path over the ${GAME_PATH_MAX_BYTES}-byte cap: ${childRel}`);
        }
      }
    }
  };
  await walk(gameDir, "");
  if (files === 0) problems.push("game/ is empty.");
  if (files > CAPS.game_max_files) problems.push(`game/ has ${files} files, over the ${CAPS.game_max_files} cap.`);
  if (bytes > CAPS.game_max_bytes) problems.push(`game/ totals ${bytes} bytes, over the ${CAPS.game_max_bytes} cap.`);
  const shotsDir = join(out, "screenshots");
  if (!(await exists(shotsDir))) {
    problems.push("screenshots/ is missing from the output directory.");
  } else {
    const shots = (await readdir(shotsDir)).sort();
    if (shots.length === 0) problems.push("screenshots/ is empty — at least one screenshot is expected.");
    if (shots.length > DOSSIER_MAX_IMAGES) problems.push(`screenshots/ has ${shots.length} images, over the ${DOSSIER_MAX_IMAGES} cap.`);
    for (const name of shots) {
      const info = await stat(join(shotsDir, name));
      if (!info.isFile() || info.size === 0) problems.push(`screenshot "${name}" is missing or empty.`);
      else if (info.size > CAPS.screenshots.max_bytes) problems.push(`screenshot "${name}" is over the ${CAPS.screenshots.max_bytes}-byte cap.`);
      else if (!/\.(png|jpe?g|gif|webp)$/i.test(name)) problems.push(`screenshot "${name}" is not a PNG/JPEG/GIF/WebP image.`);
    }
  }
  return problems;
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  await cp(join(ROOT, "game"), join(OUT, "game"), { recursive: true });
  await mkdir(join(OUT, "screenshots"), { recursive: true });
  if (await exists(join(ROOT, "screenshots"))) {
    await cp(join(ROOT, "screenshots"), join(OUT, "screenshots"), { recursive: true });
  }
  let dossier: string;
  try {
    dossier = buildDossier(OUT, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error("dossier.json was refused. Problems found in the output:");
      const problems = await findProblems(OUT);
      if (problems.length === 0) console.error("  (none found by the local checks — see the kit error below)");
      for (const p of problems) console.error(`  - ${p}`);
      console.error(`kit error: ${err.message}`);
      console.error(
        `limits: dossier text <= ${DOSSIER_MAX_BYTES} bytes, at most ${DOSSIER_MAX_IMAGES} screenshots, ` +
          `index.html <= ${INDEX_HTML_MAX_BYTES} bytes, game paths <= ${GAME_PATH_MAX_BYTES} bytes.`,
      );
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  await writeFile(join(OUT, "dossier.json"), dossier, "utf8");
  console.log(`dossier.json written (${Buffer.byteLength(dossier, "utf8")} bytes) to ${OUT}`);
}

await main();
