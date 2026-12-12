import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { OUTSIDE_CATEGORIES, OUTSIDE_MIN_PER_CATEGORY, OUTSIDE_MIN_SITELINKS, OUTSIDE_MIN_SITELINKS_BY_CATEGORY, OUTSIDE_TARGET_PER_CATEGORY, validateOutsidePacks } from './validate-outside-packs.mjs';

const requiredContentFiles = [
  'manifest.json',
  ...OUTSIDE_CATEGORIES.map(category => category + '.json'),
];

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collect(absolute));
    else if (entry.isFile() && entry.name !== 'sw.js') files.push(absolute);
  }
  return files;
}

export function validateOfflineContentIndex(manifest, datasets, targetPerCategory = OUTSIDE_TARGET_PER_CATEGORY) {
  const maximumTotal = targetPerCategory * OUTSIDE_CATEGORIES.length;
  const minimumPerCategory = manifest?.minimumPerCategory;
  const validCounts = manifest?.counts
    && OUTSIDE_CATEGORIES.every(category =>
      Number.isSafeInteger(manifest.counts[category])
      && manifest.counts[category] >= minimumPerCategory
      && manifest.counts[category] <= targetPerCategory,
    )
    && Object.keys(manifest.counts).length === OUTSIDE_CATEGORIES.length;

  if (!manifest || manifest.schema !== 1
    || manifest.total !== OUTSIDE_CATEGORIES.reduce((sum, category) => sum + (manifest.counts?.[category] ?? 0), 0)
    || manifest.targetTotal !== maximumTotal
    || manifest.targetPerCategory !== targetPerCategory
    || !Number.isSafeInteger(minimumPerCategory)
    || minimumPerCategory < 0
    || minimumPerCategory > targetPerCategory
    || !validCounts
    || manifest.minimumSitelinks !== OUTSIDE_MIN_SITELINKS
    || !manifest.minimumSitelinksByCategory
    || OUTSIDE_CATEGORIES.some(category => manifest.minimumSitelinksByCategory[category] !== OUTSIDE_MIN_SITELINKS_BY_CATEGORY[category])
    || Object.keys(manifest.minimumSitelinksByCategory).length !== OUTSIDE_CATEGORIES.length
    || manifest.total < minimumPerCategory * OUTSIDE_CATEGORIES.length
    || manifest.total > maximumTotal) {
    throw new Error('Offline release blocked: the manifest does not declare eight complete quality-filtered word packs.');
  }

  for (const category of OUTSIDE_CATEGORIES) {
    const data = datasets.get(category);
    const expectedCount = manifest.counts[category];
    if (!data || data.schema !== 1 || data.category !== category
      || data.count !== expectedCount
      || !Array.isArray(data.items)
      || data.items.length !== expectedCount
      || data.generatedAt !== manifest.generatedAt
      || data.source !== manifest.source) {
      throw new Error('Offline release blocked: the ' + category + ' pack is missing, incomplete, or from a different generation.');
    }
  }
  return manifest.total;
}

export function createServiceWorker({ shellRevision, contentRevision, shellUrls, contentUrls }) {
  return `const SHELL_CACHE = 'fable-shell-${shellRevision}';
const CONTENT_CACHE = 'fable-content-${contentRevision}';
const SHELL_URLS = ${JSON.stringify(shellUrls, null, 2)};
const CONTENT_URLS = ${JSON.stringify(contentUrls, null, 2)};

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // The application shell, all eight source packs, and curated fallback seeds
    // are stored before this worker can activate. No first-use network download is needed.
    const shell = await caches.open(SHELL_CACHE);
    const content = await caches.open(CONTENT_CACHE);
    await Promise.all([
      shell.addAll(SHELL_URLS),
      content.addAll(CONTENT_URLS),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key =>
        (key.startsWith('fable-shell-') && key !== SHELL_CACHE)
        || (key.startsWith('fable-content-') && key !== CONTENT_CACHE)
      )
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // FABLE never sends app data to a third-party host.
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/content/outside/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CONTENT_CACHE);
      const cached = await cache.match(request);
      return cached || new Response('This word pack is not bundled in this release.', {
        status: 503,
        statusText: 'Offline content unavailable',
      });
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const appShell = await cache.match('/index.html') || await cache.match('/');
      if (appShell) return appShell;
    }
    return new Response('This application asset is not available in the offline package.', {
      status: 503,
      statusText: 'Offline asset unavailable',
    });
  })());
});
`;
}

export async function main() {
  const root = fileURLToPath(new URL('../dist/', import.meta.url));
  // Validate source packs including global IDs and four-language duplicate labels.
  // Low-volume categories intentionally use the curated, bundled FABLE seed bank.
  const verified = await validateOutsidePacks();
  if (verified.total < 1) {
    throw new Error('Offline release blocked: no quality-filtered source concepts were verified.');
  }

  const files = (await collect(root)).sort();
  if (!files.some(file => relative(root, file) === 'index.html')) {
    throw new Error('Offline cache generation failed: dist/index.html is missing.');
  }

  const relativePaths = files.map(file => relative(root, file).split(sep).join('/'));
  const shellFiles = files.filter((_, index) => !relativePaths[index].startsWith('content/outside/'));
  const contentFiles = files.filter((_, index) => relativePaths[index].startsWith('content/outside/'));
  const shellPaths = relativePaths.filter(path => !path.startsWith('content/outside/'));
  const contentPaths = relativePaths.filter(path => path.startsWith('content/outside/'));

  const actualContent = new Set(contentPaths.map(path => path.replace('content/outside/', '')));
  if (actualContent.size !== requiredContentFiles.length
    || requiredContentFiles.some(path => !actualContent.has(path))) {
    throw new Error('Offline cache generation failed: dist must contain the manifest and all eight category pack files.');
  }

  const datasets = new Map();
  for (const category of OUTSIDE_CATEGORIES) {
    datasets.set(category, JSON.parse(await readFile(join(root, 'content', 'outside', category + '.json'), 'utf8')));
  }
  const manifest = JSON.parse(await readFile(join(root, 'content', 'outside', 'manifest.json'), 'utf8'));
  validateOfflineContentIndex(manifest, datasets);

  const shellUrls = [...new Set(['/', ...shellPaths.map(path => '/' + path)])];
  const contentUrls = contentPaths.map(path => '/' + path);

  async function fingerprint(fileList, pathList) {
    const entries = await Promise.all(fileList.map(async (file, index) => {
      const bytes = await readFile(file);
      return pathList[index] + ':' + createHash('sha256').update(bytes).digest('hex');
    }));
    return createHash('sha256').update(entries.join('\n')).digest('hex').slice(0, 12);
  }

  const shellRevision = await fingerprint(shellFiles, shellPaths);
  const contentRevision = await fingerprint(contentFiles, contentPaths);
  const worker = createServiceWorker({ shellRevision, contentRevision, shellUrls, contentUrls });
  await writeFile(join(root, 'sw.js'), worker, 'utf8');

  console.log(
    'FABLE 100% offline build ' + shellRevision +
    ': precached ' + shellUrls.length + ' shell assets and ' + contentUrls.length +
    ' content files (' + verified.total.toLocaleString('en-US') + ' curated localized concepts).',
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
