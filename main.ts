// NEON SERPENT CIRCUIT — hand-in program (Node 22, standard library only).
//
// The game itself is this directory's game/ folder: plain static files a
// desktop browser plays offline. This program hands it in — it copies game/
// and screenshots/ into the output directory and writes dossier.json there
// with the vendored make.fun library, refusing (with every reason listed)
// anything the scorer would refuse.
//
// Local run, outside the grader's container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run fails exactly where the
// grader's would: at most 4 screenshots of 256 KiB each, a game tree of at
// most 993 entries / 48 MiB, and no game path over 1000 bytes.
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
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, caps));
  // A silent success is indistinguishable from a lost write when the
  // grader keeps a run's output — say what was handed in, and how big.
  const bytes = lstatSync(dossierPath).size;
  console.log(`main.ts: handed in game/ + screenshots/ — dossier.json written (${bytes.toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written — ${err.message}`);
  for (const line of obviousRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * A plain-language sweep of the output tree for the cap breaches a builder
 * can fix without reading the library: oversized or surplus screenshots,
 * a missing game/index.html, an over-long game path. buildDossier stops at
 * its first refusal; this lists the obvious rest.
 */
function obviousRefusals(dir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    if (shots.length > (caps.screenshots?.max ?? 4)) {
      found.push(`screenshots/ holds ${shots.length} files (max ${caps.screenshots?.max ?? 4}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
        found.push(`screenshots/${name} is ${bytes.toLocaleString('en-US')} bytes (max ${(caps.screenshots?.max_bytes ?? 262144).toLocaleString('en-US')})`);
      }
    }
  } catch {
    found.push('screenshots/ cannot be read');
  }
  const indexPath = join(dir, 'game', 'index.html');
  if (!existsSync(indexPath)) found.push('game/index.html is missing');
  return found;
}
