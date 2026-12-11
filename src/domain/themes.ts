import type { ThemeId } from '@/domain/types';

export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly name: string;
  readonly background: string;
  readonly surface: string;
  readonly accent: string;
  readonly accent2: string;
  readonly glow: string;
}

// FABLE uses a clean ink-and-jade base with a warm coral accent.
export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'aurora',
    name: 'Ink & Jade',
    background: '#101B27',
    surface: '#1B2A3A',
    accent: '#72DCC9',
    accent2: '#FF9875',
    glow: 'rgba(114,220,201,.16)',
  },
];
