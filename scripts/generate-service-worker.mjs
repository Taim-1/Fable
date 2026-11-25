import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import { Console } from 'node:console';

const logger = new Console(process.stdout, process.stderr);

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(absolute));
    else files.push(absolute);
  }
  return files;
}

const files = await listFiles(dist);
const assets = files
  .filter(file => !file.endsWith(sep + 'sw.js'))
  .map(file => '/' + relative(dist, file).split(sep).join('/'))
  .sort();

if (!assets.includes('/index.html')) throw new Error('PWA build is missing dist/index.html.');
if (!assets.some(asset => asset.startsWith('/assets/') && asset.endsWith('.js'))) {
  throw new Error('PWA build is missing its bundled JavaScript entry point.');
}
if (!assets.some(asset => asset.startsWith('/assets/') && asset.endsWith('.css'))) {
  throw new Error('PWA build is missing its bundled stylesheet.');
}

const buildId = (process.env.GITHUB_SHA || 'local').slice(0, 10);
const cacheName = 'fable-shell-' + packageJson.version + '-' + buildId;
const shellAssets = assets.filter(asset => !asset.startsWith('/packs/'));\nconst worker = `/* FABLE offline application shell. Generated at build time. */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(['/', ...shellAssets])};

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE_URLS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('fable-shell-') && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match('/index.html');
      if (cached) return cached;
      return fetch(request);
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response.ok && (response.type === 'basic' || response.type === 'default')) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return new Response('This FABLE resource is not available offline yet.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  })());
});
`;

await writeFile(join(dist, 'sw.js'), worker, 'utf8');
const written = await readFile(join(dist, 'sw.js'), 'utf8');
if (!written.includes('event.waitUntil') || !written.includes('caches.match')) {
  throw new Error('Generated service worker failed its offline checks.');
}
logger.log('Generated FABLE offline service worker with ' + shellAssets.length + ' shell files precached; theme packs are cached on first use.');
