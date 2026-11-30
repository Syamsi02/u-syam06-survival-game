// Emberfall — the hand-in program (Node 22, standard library only).
// The game lives in game/ as plain static files a desktop browser opens offline.
// This program copies game/ and screenshots/ beside this file into the output
// directory and writes dossier.json there with the vendored make.fun library,
// the summary the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output, e.g. `MAKEFUN_OUTPUT_DIR=out node main.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  buildDossier,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: four screenshots at most, each at most
// 256 KiB; game/ at most 993 entries and 48 MiB; dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  const index = join(repoRoot, 'game', 'index.html');
  if (!existsSync(index)) {
    console.error('main.ts: game/index.html is missing — the game has no page to hand in.');
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  }
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Emberfall handed in: ${outDir}/dossier.json (${dossier.length} bytes)`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
