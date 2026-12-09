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

// Deep sapphire, pearl, soft jade and muted rose create a premium social-game identity.
export const THEMES: readonly ThemeDefinition[] = [
  { id: 'aurora', name: 'Sapphire Pearl', background: '#1C2D4A', surface: '#2B4262', accent: '#7ACFC3', accent2: '#E5A097', glow: 'rgba(122,207,195,.2)' },
];
