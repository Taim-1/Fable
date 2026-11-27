import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));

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

const files = (await collect(root)).sort();
if (!files.some(file => relative(root, file) === 'index.html')) {
  throw new Error('Offline cache generation failed: dist/index.html is missing.');
}

// Large Outside the Story packs are fetched and cached per category, not during first launch.
const relativePaths = files.map(file => relative(root, file).split(sep).join('/'));
const shellFiles = files.filter((_, index) => !relativePaths[index].startsWith('content/outside/'));
const contentFiles = files.filter((_, index) => relativePaths[index].startsWith('content/outside/'));
const shellPaths = relativePaths.filter(path => !path.startsWith('content/outside/'));
const contentPaths = relativePaths.filter(path => path.startsWith('content/outside/'));
const precache = [...new Set(['/', ...shellPaths.map(path => '/' + path)])];

async function fingerprint(fileList, pathList) {
  const entries = await Promise.all(fileList.map(async (file, index) => {
    const bytes = await readFile(file);
    return pathList[index] + ':' + createHash('sha256').update(bytes).digest('hex');
  }));
  return createHash('sha256').update(entries.join('\n')).digest('hex').slice(0, 12);
}

// Shell updates and content-pack updates have separate cache lifecycles.
const shellRevision = await fingerprint(shellFiles, shellPaths);
const contentRevision = await fingerprint(contentFiles, contentPaths);

const worker = `const CACHE_NAME = 'fable-shell-${shellRevision}';
const CONTENT_CACHE_NAME = 'fable-content-${contentRevision}';
const PRECACHE_URLS = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key =>
          (key.startsWith('fable-shell-') && key !== CACHE_NAME)
          || (key.startsWith('fable-content-') && key !== CONTENT_CACHE_NAME)
        ).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/content/outside/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CONTENT_CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return new Response('This category pack has not been downloaded yet.', {
          status: 503,
          statusText: 'Offline content unavailable'
        });
      }
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE_NAME).then(cache => cache.put('/', copy));
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request);
        return cached || caches.match('/index.html');
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match('/index.html'));
    })
  );
});
`;

await writeFile(join(root, 'sw.js'), worker, 'utf8');
console.log(`FABLE offline shell ${shellRevision}: precached ${precache.length} shell files; content revision ${contentRevision} is cached per category and retained across shell-only updates.`);
