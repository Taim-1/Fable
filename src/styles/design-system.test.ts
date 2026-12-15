import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FABLE_THEME } from '@/domain/themes';

const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const entry = readFileSync('src/main.tsx', 'utf8');
const globalStyles = readFileSync('src/styles/global.css', 'utf8');
const formStyles = readFileSync('src/styles/forms.css', 'utf8');
const sessionStyles = readFileSync('src/styles/session.css', 'utf8');
const homeStyles = readFileSync('src/styles/home.css', 'utf8');
const universeStyles = readFileSync('src/styles/fable-universe.css', 'utf8');
const homeReferenceStyles = readFileSync('src/styles/home-reference.css', 'utf8');

function cssVariable(name: string): string {
  const declaration = tokens.split('\n').find(line => line.trim().startsWith(name + ':'));
  if (!declaration) throw new Error('Missing design token: ' + name);
  return declaration.slice(declaration.indexOf(':') + 1).trim().replace(/;\s*$/, '');
}

describe('FABLE design system foundations', () => {
  it('keeps the CSS defaults aligned with the single runtime theme', () => {
    expect(cssVariable('--app-bg')).toBe(FABLE_THEME.background);
    expect(cssVariable('--app-surface')).toBe(FABLE_THEME.surface);
    expect(cssVariable('--app-panel')).toBe(FABLE_THEME.panel);
    expect(cssVariable('--app-accent')).toBe(FABLE_THEME.accent);
    expect(cssVariable('--app-coral')).toBe(FABLE_THEME.accent2);
    expect(cssVariable('--app-glow')).toBe(FABLE_THEME.glow);
    expect(cssVariable('--app-line')).toBe(FABLE_THEME.line);
    expect(cssVariable('--app-text')).toBe(FABLE_THEME.text);
    expect(cssVariable('--app-muted')).toBe(FABLE_THEME.muted);
    expect(cssVariable('--app-atmosphere')).toBe(FABLE_THEME.atmosphere);
    expect(cssVariable('--app-particle')).toBe(FABLE_THEME.particle);
  });

  it('exposes semantic color aliases that follow the live theme variables', () => {
    expect(cssVariable('--fable-color-canvas')).toBe('var(--app-bg)');
    expect(cssVariable('--fable-color-surface')).toBe('var(--app-surface)');
    expect(cssVariable('--fable-color-panel')).toBe('var(--app-panel)');
    expect(cssVariable('--fable-color-accent')).toBe('var(--app-accent)');
    expect(cssVariable('--fable-color-accent-soft')).toBe('var(--app-coral)');
    expect(cssVariable('--fable-color-text')).toBe('var(--app-text)');
    expect(cssVariable('--fable-color-text-muted')).toBe('var(--app-muted)');
    expect(cssVariable('--fable-color-border')).toBe('var(--app-line)');
    expect(cssVariable('--fable-color-glow')).toBe('var(--app-glow)');
  });

  it('provides a consistent spacing, radius, typography and motion scale', () => {
    expect(cssVariable('--fable-space-1')).toBe('4px');
    expect(cssVariable('--fable-space-2')).toBe('8px');
    expect(cssVariable('--fable-space-3')).toBe('12px');
    expect(cssVariable('--fable-space-4')).toBe('16px');
    expect(cssVariable('--fable-space-5')).toBe('20px');
    expect(cssVariable('--fable-space-6')).toBe('24px');
    expect(cssVariable('--fable-radius-control-sm')).toBe('10px');
    expect(cssVariable('--fable-radius-control')).toBe('15px');
    expect(cssVariable('--fable-radius-card')).toBe('21px');
    expect(cssVariable('--fable-radius-navigation')).toBe('23px');
    expect(cssVariable('--fable-radius-feature')).toBe('24px');
    expect(cssVariable('--fable-radius-dialog')).toBe('25px');
    expect(cssVariable('--fable-radius-pill')).toBe('999px');
    expect(cssVariable('--fable-font-md')).toBe('12px');
    expect(cssVariable('--fable-line-normal')).toBe('1.5');
    expect(cssVariable('--fable-motion-standard')).toBe('200ms');
    expect(cssVariable('--fable-ease-standard')).toBe('cubic-bezier(.2,.72,.22,1)');
  });

  it('keeps shared components connected to the token layer', () => {
    expect(globalStyles).toContain('border-radius:var(--fable-radius-card)');
    expect(globalStyles).toContain('border-radius:var(--fable-radius-feature)');
    expect(globalStyles).toContain('border-radius:var(--fable-radius-navigation)');
    expect(globalStyles).toContain('border-radius:var(--fable-radius-control)');
    expect(globalStyles).toContain('border-radius:var(--fable-radius-settings)');
    expect(globalStyles).toContain('min-height:var(--fable-control-height)');
    expect(globalStyles).toContain('transition:filter var(--fable-motion-standard)');
    expect(formStyles).toContain('border-radius:var(--fable-radius-panel)');
    expect(formStyles).toContain('border-radius:var(--fable-radius-panel-compact)');
    expect(formStyles).toContain('border-radius:var(--fable-radius-control-sm)');
    expect(sessionStyles).toContain('border-radius:var(--fable-radius-dialog)');
    expect(sessionStyles).toContain('border-radius:var(--fable-radius-navigation)');
  });

  it('keeps the approved responsive cascade while removing exact repeated rules', () => {
    expect(sessionStyles.match(/\.drawing-area \.text-button\{position:static;min-height:30px;padding:4px 8px;border:1px solid rgba\(126,159,196,\.12\);border-radius:9px\}/g)).toHaveLength(1);
    expect(sessionStyles.match(/\.session-title-row \.game-art\{position:absolute;z-index:0;inset:0;width:100%;height:100%;border:0;border-radius:inherit;background:#2B4262\}/g)).toHaveLength(1);
    expect(homeStyles.match(/\.brand-lockup--refresh\.brand-lockup--compact \.brand-wordmark \{ font-size: 19px; \}/g)).toHaveLength(1);
    expect(homeStyles).toContain('NightVerse x FABLE');
    expect(universeStyles).toContain('FABLE unified universe');
    expect(universeStyles).toContain('.fable-topbar');
    expect(homeReferenceStyles).toContain('Approved FABLE home reference and responsive overrides');
    expect(homeReferenceStyles).toContain('@media (max-width:380px)');
    expect(homeReferenceStyles).toContain('@media (max-width:760px)');
    expect(homeReferenceStyles).toContain('@media (min-width:761px) and (max-width:1050px) and (orientation:landscape)');
  });

  it('loads design tokens before all component stylesheets', () => {
    const orderedImports = [
      '@/styles/tokens.css',
      '@/styles/global.css',
      '@/styles/forms.css',
      '@/styles/session.css',
      '@/styles/privacy.css',
      '@/styles/game-art.css',
      '@/styles/home.css',
      '@/styles/fable-universe.css',
      '@/styles/home-reference.css',
    ];
    const positions = orderedImports.map(path => entry.indexOf(path));
    expect(positions.every(position => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});
