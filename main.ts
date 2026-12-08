// Backstreet Derby — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library. It exits at once:
// it never starts a server, and the grader gives it 10 seconds.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// Read the dossier back and confirm it is really there and under the
// 1.5 MiB the gate allows, so a local run fails loudly instead of handing
// in a short or oversized file.
if (process.exitCode !== 1) {
  const dossierPath = join(out, 'dossier.json');
  const bytes = statSync(dossierPath).size;
  if (bytes > 1572864) {
    console.error(`main.ts: dossier.json is ${bytes} bytes (max 1572864)`);
    process.exitCode = 1;
  } else {
    console.log(`main.ts: wrote ${dossierPath} (${bytes} bytes)`);
  }
}
