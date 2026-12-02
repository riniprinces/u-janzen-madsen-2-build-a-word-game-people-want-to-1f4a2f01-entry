// The Last Letter, handed in (Node 22, standard library only): the game is
// this directory's game/ folder, plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library, no network
// request), and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): text_max_bytes shapes the
// dossier's bytes; the others refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; more than 993 files in
// game/ or 48 MiB of game files in all, or a path under game/ over 1000
// bytes: game/ counts beside /output's own 1000-entry cap).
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
  const dossier = buildDossier(out, caps);
  const target = join(out, 'dossier.json');
  writeFileSync(target, dossier);
  console.log(`dossier.json written: ${dossier.length.toLocaleString('en-US')} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(listDossierProblems(out, caps, err));
  process.exitCode = 1;
}

// ---- what main.ts prints when buildDossier refuses ----

const fmt = (value: number): string => value.toLocaleString('en-US');

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listNames(path: string): string[] {
  try {
    return readdirSync(path);
  } catch {
    return [];
  }
}

/** Walk game/ once, counting entries and bytes and noting bad paths. */
function walkGame(dir: string, caps: DossierCaps, lines: string[]): void {
  const maxFiles = caps.game_max_files ?? 993;
  const maxBytes = caps.game_max_bytes ?? 50331648;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  let count = 0;
  let bytes = 0;
  const visit = (rel: string): void => {
    for (const name of listNames(rel === '' ? dir : join(dir, rel))) {
      const path = rel === '' ? name : `${rel}/${name}`;
      if (Buffer.byteLength(path) > maxPath) {
        lines.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(maxPath)})`);
      }
      count += 1;
      const info = lstatSync(join(dir, path));
      if (info.isDirectory()) visit(path);
      else if (info.isFile()) bytes += info.size;
      else lines.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  };
  visit('');
  if (count > maxFiles) lines.push(`dossier cap: game/ has ${fmt(count)} files and directories (max ${fmt(maxFiles)})`);
  if (bytes > maxBytes) lines.push(`dossier cap: game/'s files come to ${fmt(bytes)} bytes (max ${fmt(maxBytes)})`);
  const index = join(dir, 'index.html');
  if (!existsSync(index)) lines.push(`dossier: game/index.html is missing (the page a browser opens, at game/'s root)`);
  else if (statSync(index).size > INDEX_HTML_MAX_BYTES) {
    lines.push(`dossier cap: game/index.html is ${fmt(statSync(index).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
}

/** Check screenshots/: count, names and sizes against the same caps. */
function checkShots(dir: string, caps: DossierCaps, lines: string[]): void {
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const shots = listNames(dir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length === 0) lines.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) lines.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)})`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      lines.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const size = statSync(join(dir, name)).size;
    if (size > maxShotBytes) lines.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
  }
}

/** Every problem buildDossier would find in `dir`, one line each. */
function listDossierProblems(dir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  if (!isDirectory(gameDir)) {
    lines.push('dossier: game/ is missing or not a directory (it holds the static files, index.html at its root)');
  } else {
    walkGame(gameDir, caps, lines);
  }
  if (!isDirectory(shotsDir)) {
    lines.push('dossier: screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    checkShots(shotsDir, caps, lines);
  }
  if (lines.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length === 1 ? '1 reason' : `${lines.length} reasons`}):`,
    ...lines.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
