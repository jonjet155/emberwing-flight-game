// EMBERWING — Dawn Patrol: make.fun entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ into the output dir and writes dossier.json.
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

await mkdir(out, { recursive: true });
await cp(join(here, 'game'), join(out, 'game'), { recursive: true });
await cp(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
await writeFile(join(out, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
console.log('wrote', join(out, 'dossier.json'));
