import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { analyzeBuildDirectory, BUILD_SIZE_BUDGETS } from './report-build-size.mjs';

const roots = [];
const categories = ['food', 'drinks', 'places', 'animals', 'tools', 'clothing', 'sports', 'transport'];
const images = [
  'games/photos/mafia.webp',
  'games/photos/outside.webp',
  'games/photos/who.webp',
  'games/photos/word.webp',
  'games/photos/charades.webp',
  'games/photos/most-likely.webp',
  'games/photos/word-chain.webp',
  'games/photos/draw.webp',
  'brand/nightverse-world.webp',
];

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'fable-size-'));
  roots.push(root);
  const write = async (path, content) => {
    const file = join(root, path);
    await mkdir(file.slice(0, file.lastIndexOf('/')), { recursive: true });
    await writeFile(file, content);
  };
  await write('index.html', '<main>FABLE</main>');
  await write('assets/app.js', 'export const app = true;');
  await write('assets/app.css', '.app{display:block}');
  for (const path of images) {
    const header = Buffer.alloc(20);
    header.write('RIFF', 0, 'ascii');
    header.write('WEBP', 8, 'ascii');
    await write(path, header);
  }
  await write('games/photos/credits.json', JSON.stringify({
    photos: images.map(path => ({
      appFile: 'public/' + path,
      displayVariant: { format: 'WebP', maxWidth: 1600, quality: 88, cropped: false },
    })),
  }));
  const counts = Object.fromEntries(categories.map(category => [category, category === 'food' ? 5 : 0]));
  await write('content/outside/manifest.json', JSON.stringify({
    schema: 1, total: 5, targetTotal: 100_000, counts,
  }));
  for (const category of categories) {
    await write('content/outside/' + category + '.json', '{}');
  }
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

describe('FABLE build size and asset policy', () => {
  it('reports the offline shell, source content, local images and partial-release readiness', async () => {
    const root = await fixture();
    const { report, violations } = await analyzeBuildDirectory(root);
    expect(violations).toEqual([]);
    expect(report.outsideLibrary.sourcePackEntries).toBe(5);
    expect(report.outsideLibrary.coveragePercent).toBe(0.01);
    expect(report.outsideLibrary.releaseReady).toBe(false);
    expect(report.totals.gamePhotoBytes).toBe(9 * 20);
  });

  it('rejects original JPEGs in the packaged offline app', async () => {
    const root = await fixture();
    const file = join(root, 'photo-originals', 'master.jpg');
    await mkdir(join(root, 'photo-originals'), { recursive: true });
    await writeFile(file, Buffer.from([0xff, 0xd8, 0xff]));
    const { violations } = await analyzeBuildDirectory(root);
    expect(violations.join(' ')).toContain('Original JPEG masters');
  });

  it('rejects display images above the per-file image budget', async () => {
    const root = await fixture();
    await writeFile(join(root, images[0]), Buffer.alloc(BUILD_SIZE_BUDGETS.maxRasterImageBytes + 1));
    const { violations } = await analyzeBuildDirectory(root);
    expect(violations.join(' ')).toContain('Raster image games/photos/mafia.webp');
  });

  it('can enforce a debug APK budget without allocating a large test artifact', async () => {
    const root = await fixture();
    const apk = join(root, 'app-debug.apk');
    await writeFile(apk, Buffer.alloc(101));
    const { violations } = await analyzeBuildDirectory(root, {
      apkPath: apk,
      budgets: { ...BUILD_SIZE_BUDGETS, maxDebugApkBytes: 100 },
    });
    expect(violations.join(' ')).toContain('Android debug APK exceeds its budget');
  });

  it('rejects a missing required game or hero photograph', async () => {
    const root = await fixture();
    await rm(join(root, 'games/photos/draw.webp'));
    const { violations } = await analyzeBuildDirectory(root);
    expect(violations.join(' ')).toContain('Required offline display image is missing');
  });
});
