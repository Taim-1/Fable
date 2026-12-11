import type { Localized, ThemeId } from '@/domain/types';

export interface ThemeDefinition {
  readonly id: ThemeId;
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

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'violetNight',
    name: { ar: 'ليلة بنفسجية', en: 'Violet Night', fr: 'Nuit violette', es: 'Noche violeta' },
    background: '#090D1B', surface: '#171A31', panel: '#202445',
    accent: '#A58BFF', accent2: '#67D9EC', glow: 'rgba(144,112,255,.22)',
    atmosphere: 'linear-gradient(135deg,#15162C 0%,#101A32 52%,#090D1B 100%)',
    line: 'rgba(182,164,255,.22)', text: '#F6F4FF', muted: '#B9B7D0', particle: '#BBA8FF',
  },
  {
    id: 'ember',
    name: { ar: 'جمر', en: 'Ember', fr: 'Braise', es: 'Ascua' },
    background: '#160D12', surface: '#2A171D', panel: '#382027',
    accent: '#FF805B', accent2: '#FFC078', glow: 'rgba(255,103,71,.2)',
    atmosphere: 'linear-gradient(135deg,#321A20 0%,#21141B 54%,#160D12 100%)',
    line: 'rgba(255,153,112,.2)', text: '#FFF4EF', muted: '#D5B8AE', particle: '#FF9A69',
  },
  {
    id: 'frost',
    name: { ar: 'الصقيع', en: 'Frost', fr: 'Givre', es: 'Escarcha' },
    background: '#081522', surface: '#14283A', panel: '#1C354A',
    accent: '#79D7FF', accent2: '#D7F2FF', glow: 'rgba(87,190,255,.2)',
    atmosphere: 'linear-gradient(135deg,#1B354C 0%,#10273A 54%,#081522 100%)',
    line: 'rgba(156,220,255,.2)', text: '#F0FAFF', muted: '#B5CCD9', particle: '#C6EEFF',
  },
  {
    id: 'nebula',
    name: { ar: 'السديم', en: 'Nebula', fr: 'Nébuleuse', es: 'Nebulosa' },
    background: '#080F20', surface: '#171D3A', panel: '#20284A',
    accent: '#9B8CFF', accent2: '#F08BD6', glow: 'rgba(130,113,255,.22)',
    atmosphere: 'linear-gradient(135deg,#22234A 0%,#161B3D 48%,#080F20 100%)',
    line: 'rgba(168,148,255,.2)', text: '#F7F5FF', muted: '#BAB8D9', particle: '#E1B7FF',
  },
  {
    id: 'darkNeon',
    name: { ar: 'نيون داكن', en: 'Dark Neon', fr: 'Néon sombre', es: 'Neón oscuro' },
    background: '#070E17', surface: '#11202C', panel: '#172C38',
    accent: '#59F1D3', accent2: '#D56BFF', glow: 'rgba(53,231,201,.18)',
    atmosphere: 'linear-gradient(135deg,#102D34 0%,#111D31 54%,#070E17 100%)',
    line: 'rgba(86,239,210,.21)', text: '#EFFFFA', muted: '#A8C6C4', particle: '#74F5DE',
  },
  {
    id: 'royalGold',
    name: { ar: 'الذهب الملكي', en: 'Royal Gold', fr: 'Or royal', es: 'Oro real' },
    background: '#111016', surface: '#24202B', panel: '#302A35',
    accent: '#D7B16E', accent2: '#F1DDAA', glow: 'rgba(205,163,91,.2)',
    atmosphere: 'linear-gradient(135deg,#352A2B 0%,#211C26 52%,#111016 100%)',
    line: 'rgba(226,193,131,.2)', text: '#FBF5E9', muted: '#C9BDAA', particle: '#EBD19B',
  },
  {
    id: 'oceanBlue',
    name: { ar: 'أزرق المحيط', en: 'Ocean Blue', fr: 'Bleu océan', es: 'Azul océano' },
    background: '#061724', surface: '#102D42', panel: '#173A51',
    accent: '#56BDEB', accent2: '#6FE5D0', glow: 'rgba(52,164,222,.2)',
    atmosphere: 'linear-gradient(135deg,#153F59 0%,#0B2A40 54%,#061724 100%)',
    line: 'rgba(105,201,235,.2)', text: '#EDFAFF', muted: '#A8C8D7', particle: '#9DEBFC',
  },
  {
    id: 'crimsonBlood',
    name: { ar: 'قرمزي', en: 'Crimson', fr: 'Cramoisi', es: 'Carmesí' },
    background: '#170A14', surface: '#2B1426', panel: '#3A1A31',
    accent: '#F05D79', accent2: '#FF9B80', glow: 'rgba(238,69,105,.2)',
    atmosphere: 'linear-gradient(135deg,#39172B 0%,#251326 54%,#170A14 100%)',
    line: 'rgba(246,105,130,.2)', text: '#FFF2F5', muted: '#D4B0BC', particle: '#FF9AB0',
  },
  {
    id: 'emeraldForest',
    name: { ar: 'الغابة الزمردية', en: 'Emerald Forest', fr: 'Forêt émeraude', es: 'Bosque esmeralda' },
    background: '#081710', surface: '#14291E', panel: '#1D392A',
    accent: '#67D49B', accent2: '#D6C97B', glow: 'rgba(67,193,125,.18)',
    atmosphere: 'linear-gradient(135deg,#1B3B2A 0%,#11291F 54%,#081710 100%)',
    line: 'rgba(112,211,154,.2)', text: '#F0FFF4', muted: '#B3CBB9', particle: '#A5E8B4',
  },
  {
    id: 'cyberpunk',
    name: { ar: 'سايبربانك', en: 'Cyberpunk', fr: 'Cyberpunk', es: 'Cyberpunk' },
    background: '#0A091A', surface: '#1A1630', panel: '#261D41',
    accent: '#F05EEA', accent2: '#53E5F4', glow: 'rgba(221,66,235,.2)',
    atmosphere: 'linear-gradient(135deg,#291C45 0%,#191631 52%,#0A091A 100%)',
    line: 'rgba(233,104,235,.2)', text: '#FFF2FF', muted: '#C9B6D7', particle: '#79F0F6',
  },
];

export const DEFAULT_THEME: ThemeId = 'nebula';
export const isThemeId = (value: unknown): value is ThemeId =>
  typeof value === 'string' && THEMES.some(theme => theme.id === value);
