import type { Localized } from '@/domain/types';

export interface ThemeDefinition {
  readonly id: 'nightverse';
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

/** One permanent cinematic NightVerse palette, used across all eight game worlds. */
export const FABLE_THEME: ThemeDefinition = Object.freeze({
  id: 'nightverse',
  name: {
    ar: 'ليل نايت فيرس',
    en: 'NightVerse',
    fr: 'NightVerse',
    es: 'NightVerse',
  },
  background: '#080F22',
  surface: '#121F3D',
  panel: '#1C2C50',
  accent: '#8EA4FF',
  accent2: '#C99DFF',
  glow: 'rgba(135,145,255,.18)',
  atmosphere: 'linear-gradient(145deg,#17264C 0%,#101C3B 48%,#070D20 100%)',
  line: 'rgba(159,174,255,.2)',
  text: '#F4F5FF',
  muted: '#B8C4E8',
  particle: '#A99AFF',
});
