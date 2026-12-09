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

// A lively blue foundation with aqua and coral highlights.
export const THEMES: readonly ThemeDefinition[] = [
  { id: 'aurora', name: 'Festival Blue', background: '#17243B', surface: '#243853', accent: '#47CDBD', accent2: '#FF927B', glow: 'rgba(71,205,189,.2)' },
];
