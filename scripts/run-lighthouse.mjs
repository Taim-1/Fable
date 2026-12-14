import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const host = '127.0.0.1';
const port = Number(process.env.FABLE_PREVIEW_PORT || 4173);
const previewUrl = 'http://' + host + ':' + port + '/';
const outputDirectory = join(process.cwd(), 'build-reports');
const outputPath = join(outputDirectory, 'fable-lighthouse-mobile.html');

function delay(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function waitForPreview(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Vite preview is still starting.
    }
    await delay(250);
  }
  throw new Error('Vite preview did not become ready at ' + url);
}

function runCommand(command, args, label) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
    child.once('error', error => reject(new Error(label + ' could not start: ' + error.message)));
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(label + ' failed' + (signal ? ' with signal ' + signal : ' with exit code ' + code)));
    });
  });
}

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const preview = spawn('npm', ['run', 'preview', '--', '--host', host, '--port', String(port), '--strictPort'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  try {
    await waitForPreview(previewUrl);
    await runCommand('lighthouse', [
      previewUrl,
      '--only-categories=performance',
      '--form-factor=mobile',
      '--output=html',
      '--output-path=' + outputPath,
      '--chrome-flags=--headless --no-sandbox',
    ], 'Lighthouse mobile audit');
    console.log('Lighthouse report: ' + outputPath);
  } catch (error) {
    if (error.message.includes('lighthouse could not start')) {
      console.error('Install Lighthouse globally with Node.js 22+: npm install --global lighthouse@13.8.0');
    }
    throw error;
  } finally {
    preview.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
