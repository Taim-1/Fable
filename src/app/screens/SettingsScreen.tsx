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
 aurora:{ar:'الشفق البنفسجي',en:'Aurora Violet',fr:'Aurore violette',es:'Aurora violeta'},
 midnight:{ar:'منتصف الليل',en:'Midnight',fr:'Minuit',es:'Medianoche'},
 royal:{ar:'الملكي الذهبي',en:'Royal Gold',fr:'Or royal',es:'Oro real'},
 ocean:{ar:'المحيط الأزرق',en:'Ocean Blue',fr:'Bleu océan',es:'Azul océano'},
 crimson:{ar:'القرمزي',en:'Crimson',fr:'Cramoisi',es:'Carmesí'},
 emerald:{ar:'الغابة الزمردية',en:'Emerald Forest',fr:'Forêt émeraude',es:'Bosque esmeralda'},
 rose:{ar:'الكوارتز الوردي',en:'Rose Quartz',fr:'Quartz rose',es:'Cuarzo rosa'},
 cyber:{ar:'سايبربانك',en:'Cyberpunk',fr:'Cyberpunk',es:'Cyberpunk'},
 sunset:{ar:'الغروب',en:'Sunset',fr:'Coucher de soleil',es:'Atardecer'},
 ice:{ar:'الكريستال الجليدي',en:'Ice Crystal',fr:'Cristal de glace',es:'Cristal de hielo'},
};
export function SettingsScreen({preferences,copy,onChange,onBack,onOpenThemes,page}:Props):JSX.Element {
 const language=preferences.language;
 return (
  <section className="settings-screen">
   <button className="back-button" onClick={onBack}><span>‹</span>{copy.back}</button>
   <div className="settings-heading"><span className="eyebrow">PERSONALIZE YOUR WORLD</span><h1>{page==='themes'?copy.theme:copy.settingsTitle}</h1><p>{page==='themes'?'Ten carefully tuned atmospheres.':copy.offlineInfo}</p></div>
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