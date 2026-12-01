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

// FABLE has one fixed premium identity; no theme selection is exposed.
export const THEMES: readonly ThemeDefinition[] = [
  { id: 'aurora', name: 'Obsidian Gold', background: '#101112', surface: '#1B1D20', accent: '#C9A56A', accent2: '#E6D4B8', glow: 'rgba(201,165,106,.16)' },
];
