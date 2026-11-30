// Emberfall — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library,
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // Local runs only: a one-line receipt so the builder sees at a glance
  // that the dossier landed and how big the game tree is.
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true });
  const shotFiles = readdirSync(join(out, 'screenshots'));
  console.log(
    `main.ts: dossier.json written (${gameFiles.length} game entries, ${shotFiles.length} screenshots)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every one we can find
  // ourselves so a local run shows them all at once, then exit 1. The
  // grader keeps a run's output from you, so read this locally first.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the copied tree, one line each:
 * a cap with the path over it and what was measured, or another rule a
 * file breaks. It reads only directory listings and file sizes.
 */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  const countTree = (path: string): { entries: number; bytes: number } => {
    let entries = 0;
    let bytes = 0;
    const stack = [path];
    while (stack.length > 0) {
      const current = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(current, { withFileTypes: true });
      } catch {
        found.push(`dossier: ${current} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        entries += 1;
        const full = join(current, entry.name);
        const rel = full.slice(gameDir.length + 1);
        if (Buffer.byteLength(rel) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`dossier cap: game/${rel} is a path of ${fmt(Buffer.byteLength(rel))} bytes`);
        }
        let stat;
        try {
          stat = lstatSync(full);
        } catch {
          found.push(`dossier: game/${rel} cannot be read`);
          continue;
        }
        if (stat.isDirectory()) stack.push(full);
        else if (stat.isFile()) bytes += stat.size;
        else found.push(`dossier: game/${rel} is a symbolic link or special file`);
      }
    }
    return { entries, bytes };
  };

  try {
    const tree = countTree(gameDir);
    if (tree.entries > (caps.game_max_files ?? 993)) {
      found.push(`dossier cap: game/ has ${fmt(tree.entries)} files and directories (max ${fmt(caps.game_max_files ?? 993)})`);
    }
    if (tree.bytes > (caps.game_max_bytes ?? 50331648)) {
      found.push(`dossier cap: game/'s files come to ${fmt(tree.bytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
    }
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }

  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > (caps.screenshots?.max ?? 4)) {
      found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(caps.screenshots?.max ?? 4)})`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) {
        found.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(caps.screenshots?.max_bytes ?? 262144)})`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
