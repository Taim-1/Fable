import type { Localized } from '@/domain/types';

export interface ThemeDefinition {
  readonly id: 'midnightSapphire';
  readonly name: Localized;
  readonly background: string;
  readonly surface: string;
  readonly panel: string;
  readonly accent: string;
  readonly accent2: string;
  readonly glow: string;
  readonly atmosphere: string;
  readonly line: string;
  readonly text: string;
  readonly muted: string;
  readonly particle: string;
}

/** One fixed product palette shared by every FABLE screen and the world renderer. */
export const FABLE_THEME: ThemeDefinition = Object.freeze({
  id: 'midnightSapphire',
  name: {
    ar: 'ياقوت منتصف الليل',
    en: 'Midnight Sapphire',
    fr: 'Saphir de minuit',
    es: 'Zafiro de medianoche',
  },
  background: '#1C2D4A',
  surface: '#2B4262',
  panel: '#344F78',
  accent: '#7ACFC3',
  accent2: '#E5A097',
  glow: 'rgba(122,207,195,.18)',
  atmosphere: 'linear-gradient(135deg,#344F78 0%,#2B4262 52%,#1C2D4A 100%)',
  line: 'rgba(193,202,215,.2)',
  text: '#F4F5F3',
  muted: '#C1CAD7',
  particle: '#7ACFC3',
});
