import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, describe, it } from 'vitest';

const packageJson = JSON.parse(await readFile(resolve(process.cwd(), 'package.json'), 'utf8'));
const androidWorkflow = await readFile(resolve(process.cwd(), '.github/workflows/android.yml'), 'utf8');

describe('FABLE build release policy', () => {
  it('requires the fully validated library before the standard production build', () => {
    const buildCommand = packageJson.scripts.build;
    const fullValidation = buildCommand.indexOf('validate:outside-packs:full');
    const qaBuild = buildCommand.indexOf('build:qa');

    expect(fullValidation).toBeGreaterThanOrEqual(0);
    expect(qaBuild).toBeGreaterThan(fullValidation);
    expect(packageJson.scripts['android:sync']).toContain('npm run build');
  });

  it('keeps the partial-content builder explicit and QA-only', () => {
    expect(packageJson.scripts['build:qa']).toContain('tsc -b');
    expect(packageJson.scripts['build:qa']).toContain('vite build');
    expect(packageJson.scripts['build:qa']).toContain('scripts/generate-offline-cache.mjs');
    expect(packageJson.scripts['build:qa']).toContain('scripts/report-build-size.mjs');
    expect(androidWorkflow).toContain('node scripts/report-build-size.mjs --apk');
    expect(androidWorkflow).toContain('build-reports/fable-build-size.json');
    expect(androidWorkflow).toContain('npm run build:qa');
    expect(androidWorkflow).not.toMatch(/npm run validate:outside-packs:full/);
  });
});
