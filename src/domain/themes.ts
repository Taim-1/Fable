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

export const THEMES: readonly ThemeDefinition[] = [
  {id:'aurora',name:'Aurora Violet',background:'#100718',surface:'#21112E',accent:'#B889F2',accent2:'#E8C99B',glow:'rgba(173,113,240,.24)'},
  {id:'midnight',name:'Midnight',background:'#090E22',surface:'#141D3A',accent:'#879CF2',accent2:'#D6C6FF',glow:'rgba(104,132,238,.22)'},
  {id:'royal',name:'Royal Gold',background:'#160F0A',surface:'#2C1E17',accent:'#D8B477',accent2:'#F2DDBA',glow:'rgba(218,170,97,.2)'},
  {id:'ocean',name:'Ocean Blue',background:'#07141D',surface:'#102B3A',accent:'#79C6E6',accent2:'#D7DDF0',glow:'rgba(80,174,215,.2)'},
  {id:'crimson',name:'Crimson',background:'#170A12',surface:'#321421',accent:'#E17D9A',accent2:'#EBC7A5',glow:'rgba(218,85,128,.2)'},
  {id:'emerald',name:'Emerald',background:'#07150F',surface:'#122D22',accent:'#83D0A7',accent2:'#E8D39B',glow:'rgba(88,195,132,.2)'},
  {id:'rose',name:'Rose Quartz',background:'#1A0D19',surface:'#32172D',accent:'#E9A8CD',accent2:'#F1D9B7',glow:'rgba(220,120,183,.2)'},
  {id:'cyber',name:'Cyberpunk',background:'#090E1C',surface:'#17213C',accent:'#D3E57B',accent2:'#8CE2E6',glow:'rgba(165,225,119,.17)'},
  {id:'sunset',name:'Sunset',background:'#1A0D1B',surface:'#381C32',accent:'#F29A7A',accent2:'#F1CA93',glow:'rgba(235,126,100,.2)'},
  {id:'ice',name:'Ice Crystal',background:'#07141E',surface:'#122D40',accent:'#A3DFEB',accent2:'#F1E8D5',glow:'rgba(111,204,224,.2)'},
];