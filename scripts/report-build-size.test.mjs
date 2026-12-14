import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { analyzeBuildDirectory, BUILD_SIZE_BUDGETS, parseWebPDimensions } from './report-build-size.mjs';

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
const responsiveImages = images.map(path => path.replace(/\.webp$/u, '-640.webp'));

function makeWebP(width = 1600, height = 900) {
  const bytes = Buffer.alloc(30);
  bytes.write('RIFF', 0, 'ascii');
  bytes.writeUInt32LE(22, 4);
  bytes.write('WEBP', 8, 'ascii');
  bytes.write('VP8X', 12, 'ascii');
  bytes.writeUInt32LE(10, 16);
  bytes.writeUIntLE(width - 1, 24, 3);
  bytes.writeUIntLE(height - 1, 27, 3);
  return bytes;
}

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
    await write(path, makeWebP());
  }
  for (const path of responsiveImages) {
    await write(path, makeWebP(640, 360));
  }
  await write('games/photos/credits.json', JSON.stringify({
    photos: images.map((path, index) => ({
      appFile: 'public/' + path,
      displayVariant: { format: 'WebP', maxWidth: 1600, quality: 88, cropped: false },
      responsiveDisplayFile: 'public/' + responsiveImages[index],
      responsiveDisplayVariant: { format: 'WebP', maxWidth: 640, quality: 82, cropped: false },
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
    expect(report.totals.gamePhotoBytes).toBe(18 * 30);
    expect(report.displayImages).toHaveLength(9);
    expect(report.displayImages[0]).toMatchObject({ width: 1600, height: 900 });
    expect(report.responsiveDisplayImages).toHaveLength(9);
    expect(report.responsiveDisplayImages[0]).toMatchObject({ width: 640, height: 360 });
  });

  it('reads intrinsic WebP dimensions from the extended header', () => {
    expect(parseWebPDimensions(makeWebP(1200, 800))).toEqual({ width: 1200, height: 800 });
    expect(parseWebPDimensions(Buffer.from('not an image'))).toBeNull();
  });

  it('rejects display images wider than the 1600px asset policy', async () => {
    const root = await fixture();
    await writeFile(join(root, images[0]), makeWebP(1601, 900));
    const { violations } = await analyzeBuildDirectory(root);
    expect(violations.join(' ')).toContain('1600px source-width limit');
  });

  it('rejects responsive photos wider than the 640px mobile policy', async () => {
    const root = await fixture();
    await writeFile(join(root, responsiveImages[0]), makeWebP(641, 360));
    const { violations } = await analyzeBuildDirectory(root);
    expect(violations.join(' ')).toContain('640px source-width limit');
  });

  it('rejects a missing responsive game or hero photograph', async () => {
    const root = await fixture();
    await rm(join(root, responsiveImages[0]));
    const { violations } = await analyzeBuildDirectory(root);
    expect(violations.join(' ')).toContain('Required responsive offline image is missing');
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
