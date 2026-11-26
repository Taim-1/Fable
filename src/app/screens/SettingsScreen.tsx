import type { Language, Preferences, ThemeId } from '@/domain/types';
import { THEMES } from '@/domain/themes';
import type { MessageKey } from '@/i18n/messages';

interface Props {
  readonly preferences:Preferences;
  readonly copy:Record<MessageKey,string>;
  readonly onChange:(patch:Partial<Preferences>)=>void;
  readonly onBack:()=>void;
  readonly onOpenThemes:()=>void;
  readonly page:'themes'|'settings';
}
const themeNames:Record<ThemeId,Record<Language,string>>={
 aurora:{ar:'أوبسيديان الذهبي',en:'Obsidian Gold',fr:'Or obsidienne',es:'Oro obsidiana'},
 midnight:{ar:'منتصف الليل الكحلي',en:'Midnight Navy',fr:'Bleu nuit',es:'Azul medianoche'},
 royal:{ar:'سيلفر نوار',en:'Silver Noir',fr:'Noir argenté',es:'Negro plateado'},
 ocean:{ar:'المحيط العميق',en:'Deep Ocean',fr:'Océan profond',es:'Océano profundo'},
 crimson:{ar:'المخمل العنابي',en:'Burgundy Velvet',fr:'Velours bordeaux',es:'Terciopelo burdeos'},
 emerald:{ar:'الصالة الزمردية',en:'Emerald Lounge',fr:'Salon émeraude',es:'Salón esmeralda'},
 rose:{ar:'النادي النحاسي',en:'Copper Club',fr:'Club cuivré',es:'Club cobrizo'},
 cyber:{ar:'الأحمر الكربوني',en:'Carbon Red',fr:'Rouge carbone',es:'Rojo carbono'},
 sunset:{ar:'ليلة الياقوت',en:'Sapphire Night',fr:'Nuit saphir',es:'Noche zafiro'},
 ice:{ar:'الصقيع القطبي',en:'Arctic Frost',fr:'Givre arctique',es:'Escarcha ártica'},
};
export function SettingsScreen({preferences,copy,onChange,onBack,onOpenThemes,page}:Props):JSX.Element {
 const language=preferences.language;
 return (
  <section className="settings-screen">
   <button className="back-button" onClick={onBack}><span>‹</span>{copy.back}</button>
   <div className="settings-heading"><span className="eyebrow">PERSONALIZE YOUR WORLD</span><h1>{page==='themes'?copy.theme:copy.settingsTitle}</h1><p>{page==='themes'?(language==='ar'?'عشرة أجواء مختلفة مصممة بعناية.':language==='fr'?'Dix ambiances distinctes, soigneusement conçues.':language==='es'?'Diez ambientes distintos, diseñados con cuidado.':'Ten distinct, carefully tuned atmospheres.'):copy.offlineInfo}</p></div>
   {page==='themes'?<div className="theme-gallery">
    {THEMES.map(item=><button key={item.id} className={preferences.theme===item.id?'theme-swatch active':'theme-swatch'} onClick={()=>onChange({theme:item.id})} style={{'--swatch-bg':item.background,'--swatch-surface':item.surface,'--swatch-accent':item.accent,'--swatch-gold':item.accent2} as React.CSSProperties}>
      <span className="swatch-scene"><i/><b/><em/></span><strong>{themeNames[item.id][language]}</strong><small>{preferences.theme===item.id?'SELECTED':'FABLE THEME'}</small>
      {preferences.theme===item.id&&<span className="swatch-check">✓</span>}
    </button>)}
   </div>:<>
    <div className="settings-card">
     <div className="setting-row"><div><strong>{copy.language}</strong><small>العربية · English · Français · Español</small></div>
      <select value={language} onChange={event=>onChange({language:event.target.value as Language})} aria-label={copy.language}>
       <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
      </select>
     </div>
     <div className="setting-row"><div><strong>{copy.themes}</strong><small>{themeNames[preferences.theme][language]}</small></div><button className="subtle-button" onClick={onOpenThemes}>{copy.theme}</button></div>
     <div className="setting-row"><div><strong>{copy.sound}</strong><small>{language==='ar'?'أصوات خفيفة عند التفاعل':language==='fr'?'Sons subtils à l’interaction':'Subtle interaction sounds'}</small></div><button role="switch" aria-checked={preferences.sound} className={preferences.sound?'toggle-switch on':'toggle-switch'} onClick={()=>onChange({sound:!preferences.sound})}><i/></button></div>
     <div className="setting-row"><div><strong>{copy.motion}</strong><small>{language==='ar'?'الحد من الحركات الانتقالية':language==='fr'?'Animations réduites':'Reduce interface motion'}</small></div><button role="switch" aria-checked={preferences.reducedMotion} className={preferences.reducedMotion?'toggle-switch on':'toggle-switch'} onClick={()=>onChange({reducedMotion:!preferences.reducedMotion})}><i/></button></div>
    </div>
    <div className="about-card"><img src="/brand/fable-mark.svg" alt=""/><strong>FABLE</strong><span>{copy.tagline}</span><p>{copy.offlineInfo}</p><small>FABLE · VERSION 1.0</small></div>
   </>}
  </section>
 );
}