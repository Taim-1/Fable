import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Language, OrientationMode, PerformanceMode, Preferences } from '@/domain/types';
import { THEMES } from '@/domain/themes';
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

const orientationLabels: Record<Language, Record<OrientationMode, string>> = {\n  ar: { portrait:'عمودي', landscape:'أفقي', auto:'تلقائي' },\n  en: { portrait:'Portrait', landscape:'Landscape', auto:'Auto' },\n  fr: { portrait:'Vertical', landscape:'Horizontal', auto:'Auto' },\n  es: { portrait:'Vertical', landscape:'Horizontal', auto:'Auto' },\n};\n\nconst performanceLabels: Record<Language, Record<PerformanceMode, string>> = {
  ar: { automatic:'تلقائي', balanced:'متوازن', 'battery-saver':'توفير البطارية', 'safe-mode':'الوضع الآمن' },
  en: { automatic:'Automatic', balanced:'Balanced', 'battery-saver':'Battery Saver', 'safe-mode':'Safe Mode' },
  fr: { automatic:'Automatique', balanced:'Équilibré', 'battery-saver':'Économie de batterie', 'safe-mode':'Mode sans risque' },
  es: { automatic:'Automático', balanced:'Equilibrado', 'battery-saver':'Ahorro de batería', 'safe-mode':'Modo seguro' },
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

  const volumeRows: readonly { key: 'masterVolume' | 'musicVolume' | 'effectsVolume'; label: string; value: number }[] = [
    { key: 'masterVolume', label: copy.masterVolume, value: preferences.masterVolume },
    { key: 'musicVolume', label: copy.musicVolume, value: preferences.musicVolume },
    { key: 'effectsVolume', label: copy.effectsVolume, value: preferences.effectsVolume },
  ];

  return (
    <section className="settings-screen settings-screen--cinematic" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <button className="back-button" type="button" onClick={onBack}><span aria-hidden="true">‹</span>{copy.back}</button>

      <div className="settings-heading settings-heading--cinematic">
        <span className="eyebrow">FABLE · {experienceLabels[language]}</span>
        <h1>{copy.settingsTitle}</h1>
        <p>{copy.offlineInfo}</p>
      </div>

      <section className="settings-card settings-card--premium" aria-label={copy.settings}>
        <div className="setting-row">
          <div><strong>{copy.language}</strong><small>العربية · English · Français · Español</small></div>
          <select value={language} onChange={event => onChange({ language: event.target.value as Language })} aria-label={copy.language}>
            <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
          </select>
        </div>

        <div className="setting-row setting-row--theme">
          <div><strong>{copy.theme}</strong><small>{copy.themeDescription}</small></div>
          <div className="theme-choice-grid" role="group" aria-label={copy.theme}>
            {THEMES.map(theme => (
              <button
                key={theme.id}
                type="button"
                className={preferences.theme === theme.id ? 'theme-choice selected' : 'theme-choice'}
                aria-pressed={preferences.theme === theme.id}
                aria-label={theme.name[language]}
                title={theme.name[language]}
                onClick={() => onChange({ theme: theme.id })}
                style={{ '--theme-swatch': theme.accent, '--theme-swatch-2': theme.accent2, '--theme-bg': theme.background } as CSSProperties}
              >
                <span className="theme-choice-swatch" aria-hidden="true"><i/><b/></span>
                <small>{theme.name[language]}</small>
                <span className="theme-choice-check" aria-hidden="true">{preferences.theme === theme.id ? '✓' : ''}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div><strong>{copy.performanceMode}</strong><small>{copy.performanceDescription}</small></div>
          <select value={preferences.performanceMode} onChange={event => onChange({ performanceMode: event.target.value as PerformanceMode })} aria-label={copy.performanceMode}>
            {(['automatic', 'balanced', 'battery-saver', 'safe-mode'] as const).map(mode => (
              <option key={mode} value={mode}>{performanceLabels[language][mode]}</option>
            ))}
          </select>
        </div>

        <div className="setting-row setting-row--orientation">
          <div className="orientation-setting-copy"><strong>{copy.orientation}</strong><small>{orientationDetails[language][preferences.orientation]}</small></div>
          <div className="orientation-choice-grid" role="group" aria-label={copy.orientation}>
            {(['portrait','landscape','auto'] as const).map(mode=>(
              <button key={mode} type="button" className={preferences.orientation===mode?'orientation-choice selected':'orientation-choice'} aria-pressed={preferences.orientation===mode} onClick={()=>onChange({orientation:mode})}>
                <span className={'orientation-choice-icon orientation-choice-icon--'+mode} aria-hidden="true"><i/></span>
                <strong>{orientationLabels[language][mode]}</strong>
                <small>{mode==='auto'?(language==='ar'?'حسب الجهاز':language==='fr'?'Appareil':language==='es'?'Dispositivo':'Device'):(language==='ar'?'ثابت':language==='fr'?'Fixe':language==='es'?'Fijo':'Fixed')}</small>
                <span className="orientation-choice-check" aria-hidden="true">{preferences.orientation===mode?'✓':''}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div><strong>{copy.sound}</strong><small>{language === 'ar' ? 'تفعيل أو كتم الأصوات والأجواء' : language === 'fr' ? 'Activer ou couper les sons et ambiances' : language === 'es' ? 'Activar o silenciar sonidos y ambientes' : 'Enable or mute sounds and ambience'}</small></div>
          <button type="button" role="switch" aria-checked={preferences.sound} className={preferences.sound ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ sound: !preferences.sound })}><i /></button>
        </div>

        {volumeRows.map(row => (
          <div className="setting-row setting-row--range" key={row.key}>
            <div><strong>{row.label}</strong><small>{Math.round(row.value * 100)}%</small></div>
            <input type="range" min="0" max="1" step="0.05" value={row.value} aria-label={row.label} onChange={event => onChange({ [row.key]: Number(event.target.value) })}/>
          </div>
        ))}

        <div className="setting-row">
          <div><strong>{copy.haptics}</strong><small>{copy.hapticsDescription}</small></div>
          <button type="button" role="switch" aria-checked={preferences.haptics} className={preferences.haptics ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ haptics: !preferences.haptics })}><i /></button>
        </div>

        <div className="setting-row">
          <div><strong>{copy.motion}</strong><small>{language === 'ar' ? 'تقليل الحركة دون إخفاء التفاعلات المهمة' : language === 'fr' ? 'Réduire les mouvements sans supprimer les retours utiles' : language === 'es' ? 'Reducir el movimiento sin ocultar las respuestas importantes' : 'Reduce motion without removing useful feedback'}</small></div>
          <button type="button" role="switch" aria-checked={preferences.reducedMotion} className={preferences.reducedMotion ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ reducedMotion: !preferences.reducedMotion })}><i /></button>
        </div>
      </section>

      <div className="about-card about-card--nightverse">
        <Brand compact className="about-brand"/>
        <span>{copy.tagline}</span>
        <p>{copy.offlineInfo}</p>
        <small>FABLE · ONE SHARED UNIVERSE</small>
      </div>

      {attributions.map(credit => <aside className="data-credit" key={credit.source}>
        <strong>{creditCopy[language].title}</strong>
        <p>{creditCopy[language].description}</p>
        <a href={credit.repository} target="_blank" rel="noopener noreferrer">{credit.text}</a>
        <small>{creditCopy[language].license} · {credit.license}</small>
      </aside>)}
    </section>
  );
}
