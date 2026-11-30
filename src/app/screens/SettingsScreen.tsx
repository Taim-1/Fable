import type { Language, OrientationMode, Preferences } from '@/domain/types';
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

const orientationNames: Record<OrientationMode, Record<Language, string>> = {
  portrait: { ar: 'عمودي دائماً', en: 'Always portrait', fr: 'Toujours portrait', es: 'Siempre vertical' },
  landscape: { ar: 'أفقي دائماً', en: 'Always landscape', fr: 'Toujours paysage', es: 'Siempre horizontal' },
  auto: { ar: 'حسب اتجاه الجهاز', en: 'Follow device orientation', fr: 'Selon l’orientation de l’appareil', es: 'Según la orientación del dispositivo' },
};

export function SettingsScreen({ preferences, copy, onChange, onBack }: Props): JSX.Element {
  const language = preferences.language;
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
        <div className="setting-row">
          <div><strong>{copy.orientation}</strong><small>{orientationNames[preferences.orientation][language]}</small></div>
          <select value={preferences.orientation} onChange={event => onChange({ orientation: event.target.value as OrientationMode })} aria-label={copy.orientation}>
            <option value="portrait">{orientationNames.portrait[language]}</option>
            <option value="landscape">{orientationNames.landscape[language]}</option>
            <option value="auto">{orientationNames.auto[language]}</option>
          </select>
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
      <div className="about-card"><img src="/brand/fable-mark.svg" alt="" /><strong>FABLE</strong><span>{copy.tagline}</span><p>{copy.offlineInfo}</p><small>FABLE · VERSION 1.0</small></div>
    </section>
  );
}
