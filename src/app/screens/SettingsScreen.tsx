import { useEffect, useState } from 'react';
import type { Language, OrientationMode, Preferences } from '@/domain/types';
import { loadOutsideAttributions, type OutsideSourceAttribution } from '@/data/outside-loader';
import { Brand } from '@/app/components/Brand';
import type { MessageKey } from '@/i18n/messages';

interface Props {
  readonly preferences: Preferences;
  readonly copy: Record<MessageKey, string>;
  readonly onChange: (patch: Partial<Preferences>) => void;
  readonly onBack: () => void;
}

const experienceLabels: Record<Language, string> = {
  ar: 'تجربتك', en: 'YOUR EXPERIENCE', fr: 'VOTRE EXPÉRIENCE', es: 'TU EXPERIENCIA',
};

const orientationDetails: Record<Language, Record<OrientationMode, string>> = {
  ar: { portrait:'يبقى التطبيق عمودياً في كل الشاشات.', landscape:'يعرض التطبيق الشاشات بالوضع الأفقي.', auto:'يتبع التطبيق اتجاه الجهاز تلقائياً.' },
  en: { portrait:'Keep every screen upright.', landscape:'Use a horizontal layout throughout FABLE.', auto:'Follow the device orientation automatically.' },
  fr: { portrait:'Gardez tous les écrans à la verticale.', landscape:'Utilisez FABLE à l’horizontale.', auto:'Suivez automatiquement l’orientation de l’appareil.' },
  es: { portrait:'Mantén todas las pantallas en vertical.', landscape:'Usa FABLE en formato horizontal.', auto:'Sigue automáticamente la orientación del dispositivo.' },
};

export function SettingsScreen({ preferences, copy, onChange, onBack }: Props): JSX.Element {
  const language = preferences.language;
  const [attributions, setAttributions] = useState<readonly OutsideSourceAttribution[]>([]);

  useEffect(() => {
    let active = true;
    void loadOutsideAttributions().then(credits => {
      if (active) setAttributions(credits);
    });
    return () => { active = false; };
  }, []);

  const creditCopy: Record<Language, { title: string; license: string; description: string }> = {
    ar: {
      title: 'مصدر بيانات الأماكن',
      license: 'ترخيص المشاع الإبداعي — النسبة 4.0',
      description: 'بيانات الأماكن المختارة مقدمة من Audiala.',
    },
    en: {
      title: 'Place data source',
      license: 'Creative Commons Attribution 4.0',
      description: 'Selected place data provided by Audiala.',
    },
    fr: {
      title: 'Source des données des lieux',
      license: 'Creative Commons Attribution 4.0',
      description: 'Données sélectionnées sur les lieux fournies par Audiala.',
    },
    es: {
      title: 'Fuente de datos de lugares',
      license: 'Creative Commons Atribución 4.0',
      description: 'Datos seleccionados de lugares proporcionados por Audiala.',
    },
  };
  return (
    <section className="settings-screen">
      <button className="back-button" onClick={onBack}><span>‹</span>{copy.back}</button>
      <div className="settings-heading">
        <span className="eyebrow">FABLE · {experienceLabels[language]}</span>
        <h1>{copy.settingsTitle}</h1>
        <p>{copy.offlineInfo}</p>
      </div>
      <div className="settings-card">
        <div className="setting-row">
          <div><strong>{copy.language}</strong><small>العربية · English · Français · Español</small></div>
          <select value={language} onChange={event => onChange({ language: event.target.value as Language })} aria-label={copy.language}>
            <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
          </select>
        </div>
        <div className="setting-row setting-row--orientation">
          <div className="orientation-setting-copy"><strong>{copy.orientation}</strong><small>{orientationDetails[language][preferences.orientation]}</small></div>
          <div className="orientation-choice-grid" role="group" aria-label={copy.orientation}>
            {(['portrait','landscape','auto'] as const).map(mode=>(
              <button key={mode} type="button" className={preferences.orientation===mode?'orientation-choice selected':'orientation-choice'} aria-pressed={preferences.orientation===mode} onClick={()=>onChange({orientation:mode})}>
                <span className={'orientation-choice-icon orientation-choice-icon--'+mode} aria-hidden="true"><i/></span>
                <strong>{language==='ar'?(mode==='portrait'?'عمودي':mode==='landscape'?'أفقي':'تلقائي'):language==='fr'?(mode==='portrait'?'Vertical':mode==='landscape'?'Horizontal':'Auto'):language==='es'?(mode==='portrait'?'Vertical':mode==='landscape'?'Horizontal':'Auto'):(mode==='portrait'?'Portrait':mode==='landscape'?'Landscape':'Auto')}</strong>
                <small>{mode==='portrait'?(language==='ar'?'ثابت':language==='fr'?'Fixe':language==='es'?'Fijo':'Fixed'):mode==='landscape'?(language==='ar'?'ثابت':language==='fr'?'Fixe':language==='es'?'Fijo':'Fixed'):(language==='ar'?'حسب الجهاز':language==='fr'?'Appareil':language==='es'?'Dispositivo':'Device')}</small>
                <span className="orientation-choice-check" aria-hidden="true">{preferences.orientation===mode?'✓':''}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <div><strong>{copy.sound}</strong><small>{language === 'ar' ? 'أصوات خفيفة عند التفاعل' : language === 'fr' ? 'Sons subtils à l’interaction' : language === 'es' ? 'Sonidos sutiles al interactuar' : 'Subtle interaction sounds'}</small></div>
          <button role="switch" aria-checked={preferences.sound} className={preferences.sound ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ sound: !preferences.sound })}><i /></button>
        </div>
        <div className="setting-row">
          <div><strong>{copy.motion}</strong><small>{language === 'ar' ? 'الحد من الحركات الانتقالية' : language === 'fr' ? 'Animations réduites' : language === 'es' ? 'Reducir las animaciones' : 'Reduce interface motion'}</small></div>
          <button role="switch" aria-checked={preferences.reducedMotion} className={preferences.reducedMotion ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ reducedMotion: !preferences.reducedMotion })}><i /></button>
        </div>
      </div>
      <div className="about-card"><Brand compact className="about-brand"/><span>{copy.tagline}</span><p>{copy.offlineInfo}</p><small>FABLE · VERSION 1.0</small></div>
      {attributions.map(credit => <aside className="data-credit" key={credit.source}>
        <strong>{creditCopy[language].title}</strong>
        <p>{creditCopy[language].description}</p>
        <a href={credit.repository} target="_blank" rel="noopener noreferrer">{credit.text}</a>
        <small>{creditCopy[language].license} · {credit.license}</small>
      </aside>)}
    </section>
  );
}
