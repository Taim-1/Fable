import { useEffect, useState } from 'react';
import type { Language, PerformanceMode, Preferences } from '@/domain/types';
import { loadOutsideAttributions, type OutsideSourceAttribution } from '@/data/outside-loader';
import { Brand } from '@/app/components/Brand';
import { FableTopBar } from '@/app/components/FableTopBar';
import type { MessageKey } from '@/i18n/messages';
import { screenCopy } from '@/i18n/screen-copy';

interface Props {
  readonly preferences: Preferences;
  readonly copy: Record<MessageKey, string>;
  readonly onChange: (patch: Partial<Preferences>) => void;
  readonly onBack: () => void;
}

export function SettingsScreen({ preferences, copy, onChange, onBack }: Props): JSX.Element {
  const language = preferences.language;
  const locale = screenCopy[language];
  const performanceLabels = { automatic: copy.performanceAutomatic, balanced: copy.performanceBalanced, 'battery-saver': copy.performanceBatterySaver, 'safe-mode': copy.performanceSafeMode };
  const [attributions, setAttributions] = useState<readonly OutsideSourceAttribution[]>([]);

  useEffect(() => {
    let active = true;
    void loadOutsideAttributions().then(credits => {
      if (active) setAttributions(credits);
    });
    return () => { active = false; };
  }, []);

  const volumeRows: readonly { key: 'masterVolume' | 'musicVolume' | 'effectsVolume'; label: string; value: number }[] = [
    { key: 'masterVolume', label: copy.masterVolume, value: preferences.masterVolume },
    { key: 'musicVolume', label: copy.musicVolume, value: preferences.musicVolume },
    { key: 'effectsVolume', label: copy.effectsVolume, value: preferences.effectsVolume },
  ];

  return (
    <section className="settings-screen settings-screen--cinematic" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <FableTopBar backLabel={copy.back} onBack={onBack} />

      <div className="settings-heading settings-heading--cinematic">
        <span className="eyebrow">FABLE · {locale.experienceLabel}</span>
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

        <div className="setting-row">
          <div><strong>{copy.performanceMode}</strong><small>{copy.performanceDescription}</small></div>
          <select value={preferences.performanceMode} onChange={event => onChange({ performanceMode: event.target.value as PerformanceMode })} aria-label={copy.performanceMode}>
            {(['automatic', 'balanced', 'battery-saver', 'safe-mode'] as const).map(mode => (
              <option key={mode} value={mode}>{performanceLabels[mode]}</option>
            ))}
          </select>
        </div>

        <div className="setting-row setting-row--orientation">
          <div className="orientation-setting-copy"><strong>{copy.orientation}</strong><small>{locale.orientationDetails[preferences.orientation]}</small></div>
          <div className="orientation-choice-grid" role="group" aria-label={copy.orientation}>
            {(['portrait','landscape','auto'] as const).map(mode=>(
              <button key={mode} type="button" className={preferences.orientation===mode?'orientation-choice selected':'orientation-choice'} aria-pressed={preferences.orientation===mode} onClick={()=>onChange({orientation:mode})}>
                <span className={'orientation-choice-icon orientation-choice-icon--'+mode} aria-hidden="true"><i/></span>
                <strong>{locale.orientationLabels[mode]}</strong>
                <small>{locale.orientationBehavior[mode]}</small>
                <span className="orientation-choice-check" aria-hidden="true">{preferences.orientation===mode?'✓':''}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div><strong>{copy.sound}</strong><small>{locale.soundDescription}</small></div>
          <button type="button" role="switch" aria-label={copy.sound} aria-checked={preferences.sound} className={preferences.sound ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ sound: !preferences.sound })}><i /></button>
        </div>

        {volumeRows.map(row => (
          <div className="setting-row setting-row--range" key={row.key}>
            <div><strong>{row.label}</strong><small>{Math.round(row.value * 100)}%</small></div>
            <input type="range" min="0" max="1" step="0.05" value={row.value} aria-label={row.label} onChange={event => onChange({ [row.key]: Number(event.target.value) })}/>
          </div>
        ))}

        <div className="setting-row">
          <div><strong>{copy.haptics}</strong><small>{copy.hapticsDescription}</small></div>
          <button type="button" role="switch" aria-label={copy.haptics} aria-checked={preferences.haptics} className={preferences.haptics ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ haptics: !preferences.haptics })}><i /></button>
        </div>

        <div className="setting-row">
          <div><strong>{copy.motion}</strong><small>{locale.motionDescription}</small></div>
          <button type="button" role="switch" aria-label={copy.motion} aria-checked={preferences.reducedMotion} className={preferences.reducedMotion ? 'toggle-switch on' : 'toggle-switch'} onClick={() => onChange({ reducedMotion: !preferences.reducedMotion })}><i /></button>
        </div>
      </section>

      <div className="about-card about-card--nightverse">
        <Brand compact className="about-brand"/>
        <span>{copy.tagline}</span>
        <p>{copy.offlineInfo}</p>
        <small>FABLE · ONE SHARED UNIVERSE</small>
      </div>

      {attributions.map(credit => <aside className="data-credit" key={credit.source}>
        <strong>{locale.credit.title}</strong>
        <p>{locale.credit.description}</p>
        <a href={credit.repository} target="_blank" rel="noopener noreferrer">{credit.text}</a>
        <small>{locale.credit.license} · {credit.license}</small>
      </aside>)}
    </section>
  );
}
