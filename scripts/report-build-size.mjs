import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

const MiB = 1024 * 1024;
export const BUILD_SIZE_BUDGETS = Object.freeze({
  maxDistBytes: 24 * MiB,
  maxShellBytes: 8 * MiB,
  maxOutsidePackBytes: 16 * MiB,
  maxOutsideCategoryBytes: 4 * MiB,
  maxJavaScriptBytes: 4 * MiB,
  maxJavaScriptChunkBytes: 1 * MiB,
  maxStylesheetBytes: 512 * 1024,
  maxImageBytes: 3 * MiB,
  maxRasterImageBytes: 1 * MiB,
  maxDebugApkBytes: 80 * MiB,
});

const OUTSIDE_CATEGORIES = Object.freeze([
  'food', 'drinks', 'places', 'animals', 'tools', 'clothing', 'sports', 'transport',
]);
const REQUIRED_DISPLAY_IMAGES = Object.freeze([
  'games/photos/mafia.webp',
  'games/photos/outside.webp',
  'games/photos/who.webp',
  'games/photos/word.webp',
  'games/photos/charades.webp',
  'games/photos/most-likely.webp',
  'games/photos/word-chain.webp',
  'games/photos/draw.webp',
  'brand/nightverse-world.webp',
]);
const REQUIRED_RESPONSIVE_IMAGES = Object.freeze([
  'games/photos/mafia-640.webp',
  'games/photos/outside-640.webp',
  'games/photos/who-640.webp',
  'games/photos/word-640.webp',
  'games/photos/charades-640.webp',
  'games/photos/most-likely-640.webp',
  'games/photos/word-chain-640.webp',
  'games/photos/draw-640.webp',
  'brand/nightverse-world-640.webp',
]);
const IMAGE_PATTERN = /\.(?:webp|png|jpe?g|avif|gif|svg)$/iu;
const RASTER_PATTERN = /\.(?:webp|png|jpe?g|avif|gif)$/iu;
const JPEG_PATTERN = /\.jpe?g$/iu;
const MiBLabel = bytes => (bytes / MiB).toFixed(2) + ' MiB';

async function collectFiles(root, directory = root) {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await collectFiles(root, absolute));
    else if (entry.isFile()) {
      result.push({
        path: relative(root, absolute).split(sep).join('/'),
        absolute,
        bytes: (await stat(absolute)).size,
      });
    }
  }
  return result;
}

/** Read the intrinsic canvas dimensions from a WebP RIFF container. */
export function parseWebPDimensions(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 20
    || bytes.subarray(0, 4).toString('ascii') !== 'RIFF'
    || bytes.subarray(8, 12).toString('ascii') !== 'WEBP') return null;

  const riffEnd = Math.min(bytes.length, bytes.readUInt32LE(4) + 8);
  let offset = 12;
  while (offset + 8 <= riffEnd) {
    const kind = bytes.subarray(offset, offset + 4).toString('ascii');
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    if (end > riffEnd) return null;

    if (kind === 'VP8X' && size >= 10) {
      return {
        width: bytes.readUIntLE(start + 4, 3) + 1,
        height: bytes.readUIntLE(start + 7, 3) + 1,
      };
    }
    if (kind === 'VP8 ' && size >= 10
      && bytes[start + 3] === 0x9d && bytes[start + 4] === 0x01 && bytes[start + 5] === 0x2a) {
      return {
        width: bytes.readUInt16LE(start + 6) & 0x3fff,
        height: bytes.readUInt16LE(start + 8) & 0x3fff,
      };
    }
    if (kind === 'VP8L' && size >= 5 && bytes[start] === 0x2f) {
      const b1 = bytes[start + 1];
      const b2 = bytes[start + 2];
      const b3 = bytes[start + 3];
      const b4 = bytes[start + 4];
      return {
        width: 1 + b1 + ((b2 & 0x3f) << 8),
        height: 1 + ((b2 >> 6) | (b3 << 2) | ((b4 & 0x0f) << 10)),
      };
    }
    offset = end + (size & 1);
  }
  return null;
}

function sumBytes(files) {
  return files.reduce((total, file) => total + file.bytes, 0);
}

function asMiB(bytes) {
  return Number((bytes / MiB).toFixed(3));
}

/**
 * Inspect the generated offline web package and return both its metrics and
 * hard budget violations. Partial word packs remain valid for QA; production
 * readiness is reported separately and is still enforced by the full validator.
 */
export async function analyzeBuildDirectory(distRoot, options = {}) {
  const budgets = { ...BUILD_SIZE_BUDGETS, ...(options.budgets ?? {}) };
  const violations = [];
  let files = [];
  try {
    files = await collectFiles(distRoot);
  } catch (error) {
    violations.push('Build output directory is missing or unreadable: ' + error.message);
  }

  const byPath = new Map(files.map(file => [file.path, file]));
  const totalBytes = sumBytes(files);
  const contentFiles = files.filter(file => file.path.startsWith('content/outside/'));
  const shellFiles = files.filter(file => !file.path.startsWith('content/outside/'));
  const jsFiles = files.filter(file => /\.(?:m?js)$/iu.test(file.path));
  const cssFiles = files.filter(file => /\.css$/iu.test(file.path));
  const imageFiles = files.filter(file => IMAGE_PATTERN.test(file.path));
  const rasterFiles = imageFiles.filter(file => RASTER_PATTERN.test(file.path));
  const contentBytes = sumBytes(contentFiles);
  const shellBytes = sumBytes(shellFiles);
  const jsBytes = sumBytes(jsFiles);
  const cssBytes = sumBytes(cssFiles);
  const imageBytes = sumBytes(imageFiles);

  const checkBudget = (label, actual, maximum) => {
    if (actual > maximum) {
      violations.push(label + ' exceeds its budget: ' + MiBLabel(actual) + ' > ' + MiBLabel(maximum) + '.');
    }
  };

  if (!byPath.has('index.html')) violations.push('dist/index.html is missing.');
  checkBudget('Total offline web package', totalBytes, budgets.maxDistBytes);
  checkBudget('Application shell (excluding word packs)', shellBytes, budgets.maxShellBytes);
  checkBudget('All eight Outside source packs', contentBytes, budgets.maxOutsidePackBytes);
  checkBudget('Total JavaScript', jsBytes, budgets.maxJavaScriptBytes);
  checkBudget('Total CSS', cssBytes, budgets.maxStylesheetBytes);
  checkBudget('All raster/vector images', imageBytes, budgets.maxImageBytes);

  for (const file of jsFiles) checkBudget('JavaScript file ' + file.path, file.bytes, budgets.maxJavaScriptChunkBytes);
  for (const file of rasterFiles) checkBudget('Raster image ' + file.path, file.bytes, budgets.maxRasterImageBytes);

  const jpegFiles = files.filter(file => JPEG_PATTERN.test(file.path) || file.path.includes('photo-originals/'));
  if (jpegFiles.length) {
    violations.push('Original JPEG masters must stay in the repository archive, not the packaged app: ' +
      jpegFiles.map(file => file.path).join(', ') + '.');
  }

  for (const image of REQUIRED_DISPLAY_IMAGES) {
    const file = byPath.get(image);
    if (!file || file.bytes === 0) violations.push('Required offline display image is missing or empty: ' + image + '.');
  }
  for (const image of REQUIRED_RESPONSIVE_IMAGES) {
    const file = byPath.get(image);
    if (!file || file.bytes === 0) violations.push('Required responsive offline image is missing or empty: ' + image + '.');
  }

  const webpDimensions = [];
  for (const file of files.filter(item => /\.webp$/iu.test(item.path))) {
    const header = await readFile(file.absolute);
    const dimensions = parseWebPDimensions(header);
    if (!dimensions || dimensions.width < 1 || dimensions.height < 1) {
      violations.push('Invalid WebP container or unreadable image dimensions: ' + file.path + '.');
      continue;
    }
    webpDimensions.push({ path: file.path, ...dimensions, bytes: file.bytes });
    if (REQUIRED_DISPLAY_IMAGES.includes(file.path) && dimensions.width > 1600) {
      violations.push('Display image exceeds the 1600px source-width limit: ' + file.path + ' (' + dimensions.width + 'px).');
    }
    if (REQUIRED_RESPONSIVE_IMAGES.includes(file.path) && dimensions.width > 640) {
      violations.push('Responsive image exceeds the 640px source-width limit: ' + file.path + ' (' + dimensions.width + 'px).');
    }
  }

  const creditsFile = byPath.get('games/photos/credits.json');
  if (!creditsFile) {
    violations.push('The local photo attribution file is missing from the offline build.');
  } else {
    try {
      const credits = JSON.parse(await readFile(creditsFile.absolute, 'utf8'));
      const creditedPhotos = Array.isArray(credits.photos) ? credits.photos : [];
      const creditedPaths = new Set();
      const responsiveCreditedPaths = new Set();
      for (const photo of creditedPhotos) {
        if (!photo || typeof photo.appFile !== 'string' || !photo.appFile.startsWith('public/')) {
          violations.push('A photo credit has no valid packaged appFile path.');
          continue;
        }
        const path = photo.appFile.slice('public/'.length);
        creditedPaths.add(path);
        if (!byPath.has(path)) violations.push('A credited offline photo is missing: ' + path + '.');
        if (typeof photo.responsiveDisplayFile !== 'string' || !photo.responsiveDisplayFile.startsWith('public/')) {
          violations.push('A photo has no valid responsive display file path.');
        } else {
          const responsivePath = photo.responsiveDisplayFile.slice('public/'.length);
          responsiveCreditedPaths.add(responsivePath);
          if (!byPath.has(responsivePath)) violations.push('A responsive photo copy is missing: ' + responsivePath + '.');
          const responsiveVariant = photo.responsiveDisplayVariant;
          if (!responsiveVariant || responsiveVariant.format !== 'WebP' || responsiveVariant.cropped !== false
            || !Number.isSafeInteger(responsiveVariant.maxWidth) || responsiveVariant.maxWidth > 640
            || !Number.isSafeInteger(responsiveVariant.quality) || responsiveVariant.quality > 82) {
            violations.push('A responsive photo does not comply with the documented 640px no-crop WebP policy: ' + responsivePath + '.');
          }
        }
        const variant = photo.displayVariant;
        if (!variant || variant.format !== 'WebP' || variant.cropped !== false
          || !Number.isSafeInteger(variant.maxWidth) || variant.maxWidth > 1600
          || !Number.isSafeInteger(variant.quality) || variant.quality > 88) {
          violations.push('A photo does not comply with the documented 1600px no-crop WebP policy: ' + path + '.');
        }
      }
      if (creditedPhotos.length !== REQUIRED_DISPLAY_IMAGES.length
        || REQUIRED_DISPLAY_IMAGES.some(path => !creditedPaths.has(path))
        || REQUIRED_RESPONSIVE_IMAGES.some(path => !responsiveCreditedPaths.has(path))) {
        violations.push('Photo credits must describe the nine full-size images and all nine responsive copies.');
      }
    } catch (error) {
      violations.push('Photo attribution JSON is invalid: ' + error.message);
    }
  }

  const categoryDetails = [];
  let sourcePackEntries = 0;
  let sourcePackTarget = 100_000;
  const manifestFile = byPath.get('content/outside/manifest.json');
  if (!manifestFile) {
    violations.push('Outside source manifest is missing from the offline build.');
  } else {
    try {
      const manifest = JSON.parse(await readFile(manifestFile.absolute, 'utf8'));
      sourcePackEntries = Number.isSafeInteger(manifest.total) ? manifest.total : 0;
      sourcePackTarget = Number.isSafeInteger(manifest.targetTotal) ? manifest.targetTotal : sourcePackTarget;
      for (const category of OUTSIDE_CATEGORIES) {
        const path = 'content/outside/' + category + '.json';
        const pack = byPath.get(path);
        const count = Number.isSafeInteger(manifest.counts?.[category]) ? manifest.counts[category] : 0;
        const bytes = pack?.bytes ?? 0;
        categoryDetails.push({ category, entries: count, bytes, sizeMiB: asMiB(bytes), complete: count === 12_500 });
        if (!pack || bytes === 0) violations.push('Outside source pack is missing or empty: ' + category + '.');
        checkBudget('Outside category pack ' + category, bytes, budgets.maxOutsideCategoryBytes);
      }
    } catch (error) {
      violations.push('Outside source manifest is invalid: ' + error.message);
    }
  }

  let apkBytes = null;
  if (options.apkPath) {
    try {
      apkBytes = (await stat(options.apkPath)).size;
      if (apkBytes === 0) violations.push('Android debug APK is empty.');
      checkBudget('Android debug APK', apkBytes, budgets.maxDebugApkBytes);
    } catch (error) {
      violations.push('Android debug APK is missing or unreadable: ' + error.message);
    }
  }

  const largestFiles = [...files]
    .sort((left, right) => right.bytes - left.bytes)
    .slice(0, 15)
    .map(file => ({ path: file.path, bytes: file.bytes, sizeMiB: asMiB(file.bytes) }));

  const report = {
    schema: 1,
    generatedAt: new Date().toISOString(),
    budgets,
    totals: {
      files: files.length,
      totalBytes,
      totalMiB: asMiB(totalBytes),
      shellBytes,
      shellMiB: asMiB(shellBytes),
      outsidePackBytes: contentBytes,
      outsidePackMiB: asMiB(contentBytes),
      javascriptBytes: jsBytes,
      javascriptMiB: asMiB(jsBytes),
      stylesheetBytes: cssBytes,
      stylesheetMiB: asMiB(cssBytes),
      imageBytes,
      imageMiB: asMiB(imageBytes),
      gamePhotoBytes: sumBytes(files.filter(file =>
        (file.path.startsWith('games/photos/') && file.path.endsWith('.webp'))
        || file.path === 'brand/nightverse-world.webp'
        || file.path === 'brand/nightverse-world-640.webp')),
      apkBytes,
      apkMiB: apkBytes === null ? null : asMiB(apkBytes),
    },
    outsideLibrary: {
      sourcePackEntries,
      targetEntries: sourcePackTarget,
      coveragePercent: sourcePackTarget > 0 ? Number((sourcePackEntries / sourcePackTarget * 100).toFixed(2)) : 0,
      releaseReady: sourcePackTarget > 0 && sourcePackEntries === sourcePackTarget
        && categoryDetails.every(category => category.complete),
      categories: categoryDetails,
    },
    largestFiles,
    displayImages: webpDimensions.filter(image => REQUIRED_DISPLAY_IMAGES.includes(image.path)),
    responsiveDisplayImages: webpDimensions.filter(image => REQUIRED_RESPONSIVE_IMAGES.includes(image.path)),
    violations,
  };

  return { report, violations };
}

export async function writeBuildSizeReport(distRoot, options = {}) {
  const result = await analyzeBuildDirectory(distRoot, options);
  const outputPath = options.outputPath ?? join(process.cwd(), 'build-reports', 'fable-build-size.json');
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(result.report, null, 2) + '\n', 'utf8');

  const { totals, outsideLibrary } = result.report;
  console.log(
    'FABLE offline package: ' + MiBLabel(totals.totalBytes) +
    ' total · shell ' + MiBLabel(totals.shellBytes) +
    ' · word packs ' + MiBLabel(totals.outsidePackBytes) +
    ' · images ' + MiBLabel(totals.imageBytes) +
    (totals.apkBytes === null ? '' : ' · debug APK ' + MiBLabel(totals.apkBytes)),
  );
  console.log(
    'Outside source data: ' + outsideLibrary.sourcePackEntries.toLocaleString('en-US') +
    '/' + outsideLibrary.targetEntries.toLocaleString('en-US') +
    ' (' + outsideLibrary.coveragePercent + '%); production content gate: ' +
    (outsideLibrary.releaseReady ? 'READY' : 'BLOCKED — QA fallback remains enabled.'),
  );

  if (result.violations.length) {
    for (const violation of result.violations) console.error('SIZE BUDGET: ' + violation);
    throw new Error('FABLE build size validation failed with ' + result.violations.length + ' violation(s).');
  }
  return result.report;
}

const DIST = join(process.cwd(), 'dist');
const scriptArgument = (process.argv[1] ?? '').split(String.fromCharCode(92)).join('/');
const isDirectExecution = scriptArgument === 'scripts/report-build-size.mjs'
  || scriptArgument.endsWith('/scripts/report-build-size.mjs');

if (isDirectExecution) {
  const apkFlag = process.argv.indexOf('--apk');
  const apkPath = apkFlag >= 0 ? process.argv[apkFlag + 1] : undefined;
  const outputFlag = process.argv.indexOf('--output');
  const outputPath = outputFlag >= 0 ? process.argv[outputFlag + 1] : undefined;
  if (apkFlag >= 0 && !apkPath) throw new Error('--apk requires a file path.');
  if (outputFlag >= 0 && !outputPath) throw new Error('--output requires a file path.');
  writeBuildSizeReport(DIST, { apkPath, outputPath }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
