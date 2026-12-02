// main.ts — BIDWORD hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output by default) and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only; no network, no randomness, no clock —
// the same repository always hands in the same dossier bytes.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Repo root derived from this file's own URL, so the hand-in works no
// matter which directory the grader runs `node /bot/main.ts` from.
// (fileURLToPath of the '.' URL already yields the directory — no dirname.)
const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

// The gate rejects dotfiles in the output tree, so neither copy brings
// along a file whose name starts with ".". The check looks at the file's
// own name, not the whole path.
function skipDotfiles(path: string): boolean {
  const name = path.split(/[\\/]/).pop() || '';
  return !name.startsWith('.');
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'), { recursive: true, filter: skipDotfiles });
  cpSync(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'), { recursive: true, filter: skipDotfiles });
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

try {
  main();
} catch (error) {
  if (error instanceof DossierError) {
    console.error('dossier refused: ' + error.message);
  } else {
    console.error('hand-in failed: ' + (error instanceof Error ? error.message : String(error)));
  }
  process.exit(1);
}
