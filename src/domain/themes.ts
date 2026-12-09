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

// A vivid ocean-blue foundation with mint and coral highlights.
export const THEMES: readonly ThemeDefinition[] = [
  { id: 'aurora', name: 'Ocean Pop', background: '#20365E', surface: '#2D4A76', accent: '#63D9C9', accent2: '#FF8778', glow: 'rgba(99,217,201,.24)' },
];
