// Tideglass Keeper entry point for the make.fun grader.
// Copies the static game and its screenshots into the output directory, then
// writes dossier.json with the kit's buildDossier so the bytes match the scorer.
// All input paths resolve from this file's own location, never from the cwd,
// so the program works from any working directory and on a read-only tree.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const dest = join(out, name);
  rmSync(dest, { recursive: true, force: true });
  cpSync(join(here, name), dest, { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('tideglass keeper dossier bytes', Buffer.byteLength(dossier));
