import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stylesheet = readFileSync('src/styles/home-reference.css', 'utf8');

describe('FABLE responsive home CSS contracts', () => {
  it('keeps the narrow 360px layout overrides', () => {
    expect(stylesheet).toMatch(/@media\s*\(max-width:380px\)[\s\S]*?\.home-reference \.home-v3-card-content>strong\{font-size:11px\}/);
    expect(stylesheet).toMatch(/@media\s*\(max-width:380px\)[\s\S]*?\.home-reference \.home-v3-nav\{min-height:60px\}/);
  });

  it('keeps the two-column touch layout for 412px phones', () => {
    expect(stylesheet).toMatch(/@media \(max-width:1050px\) \{[\s\S]*?\.home-reference \.home-v3-game-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:14px\}/);
    expect(stylesheet).toMatch(/@media \(max-width:760px\) \{[\s\S]*?\.home-reference \.home-v3-game-grid\{gap:11px\}/);
    expect(stylesheet).toContain('.home-reference .home-v3-card-content>strong{font-size:13px}');
  });

  it('keeps tablet portrait at two columns and tablet landscape at four', () => {
    expect(stylesheet).toMatch(/@media \(max-width:1050px\) \{[\s\S]*?\.home-reference \.home-v3-game-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
    expect(stylesheet).toMatch(/@media \(min-width:761px\) and \(max-width:1050px\) and \(orientation:landscape\) \{[\s\S]*?\.home-reference \.home-v3-game-grid \{ grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  });

  it('preserves reduced-motion overrides for the home animation', () => {
    expect(stylesheet).toMatch(/@media \(prefers-reduced-motion:reduce\) \{[\s\S]*?\.home-reference \.home-v3-game-grid \{ animation:none!important; \}/);
  });
});
