// Lantern Deep — make.fun hand-in program.
//
// Copies this repository's game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and writes a
// dossier.json beside them: the full source as one readable text (so judges
// can outline the architecture) plus the four screenshots as base64 JPEGs
// with SHA-256 digests. The copy is sorted and timestamp-free, so two runs
// over the same repository write byte-identical output. Entries past a cap
// are refused loudly instead of handed in broken.

import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CAPS = {
  textMaxBytes: 163840,
  gameTextMaxBytes: 153600,
  screenshotsMax: 4,
  screenshotMaxBytes: 262144,
  gameMaxFiles: 993,
  gameMaxBytes: 50331648,
} as const;

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

/** Every file under a directory, as sorted POSIX paths relative to it. */
function listFiles(root: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(root, rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found.sort();
}

/** Copy one tree file by file in sorted order, so the output is stable. */
function copyTree(fromDir: string, toDir: string): string[] {
  const files = listFiles(fromDir);
  for (const rel of files) {
    const target = join(toDir, rel);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(fromDir, rel), target);
  }
  return files;
}

/** Fence language for a source file, from its extension. */
function fenceLanguage(path: string): string {
  if (path.endsWith('.html')) return 'html';
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.js') || path.endsWith('.mjs')) return 'js';
  if (path.endsWith('.ts')) return 'ts';
  if (path.endsWith('.json')) return 'json';
  return 'text';
}

/**
 * Reading order for the dossier: the page shell first, then the entry
 * point, then the remaining modules alphabetically, styles last — the
 * order a judge would open them in an editor.
 */
function readingOrder(files: string[]): string[] {
  const rank = (path: string): number => {
    if (path === 'index.html') return 0;
    if (path === 'src/main.js') return 1;
    if (path.endsWith('.css')) return 3;
    return 2;
  };
  return [...files].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
}

/** Build the dossier text: a header census plus every source file. */
function buildDossierText(gameDir: string, gameFiles: string[]): string {
  let totalBytes = 0;
  const sections: string[] = [];
  for (const rel of readingOrder(gameFiles)) {
    const bytes = readFileSync(join(gameDir, rel));
    totalBytes += bytes.byteLength;
    const source = bytes.toString('utf8');
    const lines = source.split('\n').length - (source.endsWith('\n') ? 1 : 0);
    sections.push(
      `### game/${rel} (${lines} lines, ${bytes.byteLength} bytes)\n\n` +
      `\`\`\`${fenceLanguage(rel)}\n${source}${source.endsWith('\n') ? '' : '\n'}\`\`\``,
    );
  }
  const directories = new Set(gameFiles.map((f) => dirname(f))).size;
  const header = [
    '## Game',
    '',
    `Source files: ${gameFiles.length} (${totalBytes} bytes)`,
    'Vendored files: 0 (0 bytes)',
    'Assets: none',
    `Totals: ${gameFiles.length + directories} files and directories (${totalBytes} bytes)`,
    '',
    '## Sources',
    '',
  ].join('\n');
  return `${header}\n${sections.join('\n\n')}\n`;
}

interface DossierImage {
  base64: string;
  media_type: string;
  name: string;
  sha256: string;
}

/** Read the screenshots into dossier image records, refusing oversize. */
function buildImages(shotsDir: string, shotFiles: string[]): DossierImage[] {
  const images: DossierImage[] = [];
  for (const rel of shotFiles) {
    const bytes = readFileSync(join(shotsDir, rel));
    if (bytes.byteLength > CAPS.screenshotMaxBytes) {
      throw new Error(
        `hand-in refused: screenshots/${rel} is ${bytes.byteLength} bytes, ` +
        `over the ${CAPS.screenshotMaxBytes}-byte screenshot cap`);
    }
    images.push({
      base64: bytes.toString('base64'),
      media_type: 'image/jpeg',
      name: rel,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  return images;
}

function handIn(): void {
  for (const required of ['game', 'screenshots']) {
    if (!existsSync(join(repoRoot, required)) ||
        !statSync(join(repoRoot, required)).isDirectory()) {
      throw new Error(`hand-in refused: ${required}/ is missing beside main.ts`);
    }
  }

  mkdirSync(outputDir, { recursive: true });
  // Clear only the paths this program owns, so a rerun cannot leave stale
  // files from an earlier hand-in mixed into the dossier.
  for (const owned of ['game', 'screenshots', 'dossier.json']) {
    rmSync(join(outputDir, owned), { recursive: true, force: true });
  }

  const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  const shotFiles = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

  if (gameFiles.length > CAPS.gameMaxFiles) {
    throw new Error(`hand-in refused: ${gameFiles.length} game files, over the ${CAPS.gameMaxFiles} cap`);
  }
  if (shotFiles.length > CAPS.screenshotsMax) {
    throw new Error(`hand-in refused: ${shotFiles.length} screenshots, over the ${CAPS.screenshotsMax} cap`);
  }

  const text = buildDossierText(join(outputDir, 'game'), gameFiles);
  const textBytes = Buffer.byteLength(text, 'utf8');
  const gameTextBytes = gameFiles.reduce(
    (sum, rel) => sum + statSync(join(outputDir, 'game', rel)).size, 0);
  if (gameTextBytes > CAPS.gameTextMaxBytes) {
    throw new Error(
      `hand-in refused: game text is ${gameTextBytes} bytes, over the ${CAPS.gameTextMaxBytes}-byte cap`);
  }
  if (textBytes > CAPS.textMaxBytes) {
    throw new Error(
      `hand-in refused: dossier text is ${textBytes} bytes, over the ${CAPS.textMaxBytes}-byte cap`);
  }

  const dossier = {
    cover: 0,
    images: buildImages(join(outputDir, 'screenshots'), shotFiles),
    schema: 'makefun/dossier/v1',
    text,
  };
  const dossierJson = JSON.stringify(dossier);
  writeFileSync(join(outputDir, 'dossier.json'), dossierJson);
  console.log(`Lantern Deep handed in to ${outputDir}`);
  console.log(`  game/        ${gameFiles.length} files, ${gameTextBytes} bytes of text`);
  console.log(`  screenshots/ ${shotFiles.length} files`);
  console.log(`  dossier.json ${Buffer.byteLength(dossierJson, 'utf8')} bytes`);
}

handIn();
