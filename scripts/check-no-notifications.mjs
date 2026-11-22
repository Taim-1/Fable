/* global process, console, URL */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx']);
const forbiddenPatterns = [
  { label: 'Notification.requestPermission()', pattern: /\bNotification\s*\.\s*requestPermission\s*\(/ },
  { label: 'new Notification()', pattern: /\bnew\s+Notification\s*\(/ },
  { label: 'PushManager', pattern: /\bPushManager\b/ },
  { label: 'pushManager.subscribe()', pattern: /\bpushManager\s*\.\s*subscribe\s*\(/ },
  { label: 'ServiceWorkerRegistration.showNotification()', pattern: /\bshowNotification\s*\(/ },
];

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(path));
    } else if (sourceExtensions.has(path.slice(path.lastIndexOf('.')))) {
      files.push(path);
    }
  }
  return files;
}

const violations = [];
for (const file of await collectFiles(sourceRoot)) {
  const content = await readFile(file, 'utf8');
  for (const rule of forbiddenPatterns) {
    if (rule.pattern.test(content)) {
      violations.push(`${relative(sourceRoot, file)} uses ${rule.label}`);
    }
  }
}

if (violations.length > 0) {
  console.error('FABLE must not request or display system/browser push notifications:');
  for (const violation of violations) console.error(`- ${violation}`);
  process.exitCode = 1;
} else {
  console.log('Notification policy verified: no browser or push notification APIs are used.');
}
