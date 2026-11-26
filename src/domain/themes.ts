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
  {id:'aurora',name:'Obsidian Gold',background:'#101112',surface:'#1B1D20',accent:'#C9A56A',accent2:'#E6D4B8',glow:'rgba(201,165,106,.16)'},
  {id:'midnight',name:'Midnight Navy',background:'#090F18',surface:'#151F2B',accent:'#86A9C7',accent2:'#D5C8AD',glow:'rgba(105,151,190,.17)'},
  {id:'royal',name:'Silver Noir',background:'#111315',surface:'#22262A',accent:'#BFC5CC',accent2:'#E4D8C5',glow:'rgba(191,197,204,.14)'},
  {id:'ocean',name:'Deep Ocean',background:'#07171C',surface:'#10282D',accent:'#65B7B1',accent2:'#D8CBAE',glow:'rgba(80,174,165,.16)'},
  {id:'crimson',name:'Burgundy Velvet',background:'#190D12',surface:'#301820',accent:'#C77B83',accent2:'#E6C9A9',glow:'rgba(190,91,105,.16)'},
  {id:'emerald',name:'Emerald Lounge',background:'#09150F',surface:'#17291F',accent:'#8EBA91',accent2:'#D8C69B',glow:'rgba(100,164,116,.16)'},
  {id:'rose',name:'Copper Club',background:'#17110D',surface:'#2A211A',accent:'#C58B62',accent2:'#E7D0B0',glow:'rgba(197,139,98,.16)'},
  {id:'cyber',name:'Carbon Red',background:'#141011',surface:'#281A1B',accent:'#D16F69',accent2:'#E6C9B0',glow:'rgba(209,111,105,.15)'},
  {id:'sunset',name:'Sapphire Night',background:'#0B1020',surface:'#18213A',accent:'#809AD0',accent2:'#D8D0BB',glow:'rgba(112,137,202,.16)'},
  {id:'ice',name:'Arctic Frost',background:'#10171B',surface:'#202B31',accent:'#A9C7D1',accent2:'#E8E3D7',glow:'rgba(169,199,209,.15)'},
];