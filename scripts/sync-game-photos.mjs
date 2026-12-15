import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MAX_BYTES = 48 * 1024;
const GAME_ART = Object.freeze([
  { id: 'mafia', alt: 'A secret-role mystery table surrounded by shadowy silhouettes and glowing cards.' },
  { id: 'outside', alt: 'A lone traveler follows a branching path through a mountain landscape.' },
  { id: 'who', alt: 'A person faces a luminous mirror, reflecting the theme of identity.' },
  { id: 'word', alt: 'Wooden letter tiles and an open notebook sit on a warmly lit desk.' },
  { id: 'charades', alt: 'A performer acts on a theater stage beneath a focused spotlight.' },
  { id: 'most-likely', alt: 'Friends point and laugh together around a party table.' },
  { id: 'word-chain', alt: 'A winding chain of linked word tiles glows across a dark surface.' },
  { id: 'draw', alt: 'A hand sketches in an open drawing book with a pencil.' },
]);

async function validateArtwork(game) {
  const relativePath = 'public/games/artwork/' + game.id + '.svg';
  const filePath = join(ROOT, relativePath);
  const [source, metadata] = await Promise.all([readFile(filePath, 'utf8'), stat(filePath)]);
  if (metadata.size < 1200 || metadata.size > MAX_BYTES) {
    throw new Error(relativePath + ': unexpected SVG size ' + metadata.size + ' bytes.');
  }
  if (!/^\s*<svg\b/.test(source) || !/width="640"/.test(source)
    || !/height="960"/.test(source) || !/viewBox="0 0 640 960"/.test(source)) {
    throw new Error(relativePath + ': expected a self-contained 640×960 SVG cover.');
  }
  if (/<image[^>]+(?:href|xlink:href)=["']https?:/i.test(source)) {
    throw new Error(relativePath + ': remote image references are not allowed.');
  }
  return {
    gameId: game.id, appFile: relativePath, source: 'Original FABLE vector illustration',
    alt: game.alt, bytes: metadata.size, dimensions: { width: 640, height: 960 }, format: 'SVG',
  };
}

export async function syncGamePhotos() {
  const validated = [];
  for (const game of GAME_ART) validated.push(await validateArtwork(game));
  const creditsPath = join(ROOT, 'public/games/photos/credits.json');
  await mkdir(dirname(creditsPath), { recursive: true });
  let existing = {};
  try { existing = JSON.parse(await readFile(creditsPath, 'utf8')); } catch { /* First metadata generation. */ }
  const gameIds = new Set(GAME_ART.map(game => game.id));
  const preserved = Array.isArray(existing.photos) ? existing.photos.filter(photo => !photo.gameId || !gameIds.has(photo.gameId)) : [];
  const credits = {
    artworkVersion: 3,
    note: 'The eight game covers are original FABLE vector illustrations bundled locally. Existing brand-photo attribution is preserved below.',
    photos: [...validated, ...preserved],
  };
  const serialized = JSON.stringify(credits, null, 2) + '\n';
  const before = await readFile(creditsPath, 'utf8').catch(() => '');
  if (before !== serialized) await writeFile(creditsPath, serialized, 'utf8');
  console.log('Validated ' + validated.length + ' local FABLE SVG game covers; no remote game-art downloads.');
  return validated;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  syncGamePhotos().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
