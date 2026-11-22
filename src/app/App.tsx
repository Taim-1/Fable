import { useEffect, useState, type CSSProperties, type JSX } from 'react';
import { APP_NAME } from '@/constants/app';
import { EventBus } from '@/engine/event-bus/event-bus';
import { storageService } from '@/services/storage/storage-service';
import { DEFAULT_THEME_ID, getTheme, getThemeStyle, isThemeId, THEME_IDS, THEMES, type ThemeId } from '@/theme/theme';
import type { SupportedLanguage } from '@/types/events';

type UiLanguage = Extract<SupportedLanguage, 'ar' | 'en'>;

interface AppPreferences {
  readonly theme: ThemeId;
  readonly language: UiLanguage;
}

const preferencesKey = storageService.keyFor('settings', 'appearance');
const appEvents = new EventBus();

const copy = {
  en: {
    signature: 'A LITTLE SPACE FOR BIG MOMENTS',
    themeButton: 'Appearance',
    kicker: 'THE TABLE IS YOURS',
    headline: 'Make room for\na good story.',
    description: 'A beautifully considered home for the games, people, and little moments you will talk about later.',
    primary: 'Choose your atmosphere',
    secondary: 'Discover FABLE',
    visualLabel: 'MADE TO BE SHARED',
    visualTitle: 'The best moments happen together.',
    visualCaption: 'FOUR GAMES · ONE SHARED SPACE',
    sectionKicker: 'THE FABLE FEEL',
    sectionTitle: 'Thoughtful by nature.',
    sectionCopy: 'Every detail has a reason. Nothing gets in the way of the people around you.',
    features: [
      ['01', 'Made for together', 'A shared space that keeps the focus on your people.'],
      ['02', 'A little more you', 'Ten distinct atmospheres, ready when you are.'],
      ['03', 'Easy from the start', 'A clear, welcoming experience without the clutter.'],
    ],
    themeTitle: 'Set the atmosphere',
    themeCopy: 'Choose a palette. The whole space shifts with you.',
    close: 'Close',
    selected: 'Selected',
    footer: 'GOOD THINGS HAPPEN AROUND A TABLE.',
  },
  ar: {
    signature: 'مساحة صغيرة للحظات كبيرة',
    themeButton: 'المظهر',
    kicker: 'الطاولة إلكم',
    headline: 'كل لَمّة\nإلها حكاية.',
    description: 'مساحة مرتّبة تجمع الألعاب والناس واللحظات الصغيرة اللي بتضلّ بالذاكرة.',
    primary: 'اختاروا أجواءكم',
    secondary: 'اكتشفوا FABLE',
    visualLabel: 'مصمّم لتلعبوا سوا',
    visualTitle: 'أحلى اللحظات بتصير لما نكون سوا.',
    visualCaption: 'أربع ألعاب · مساحة واحدة',
    sectionKicker: 'روح FABLE',
    sectionTitle: 'كل تفصيل إله معنى.',
    sectionCopy: 'واجهة هادئة وواضحة، بتترك المساحة الأهم للناس اللي حواليكم.',
    features: [
      ['01', 'مصمّم للّمة', 'مساحة مشتركة بتخلّي التركيز على بعضكم.'],
      ['02', 'على ذوقكم', 'عشرة أجواء مختلفة، اختاروا اللي بتحبّوه.'],
      ['03', 'بسيط من البداية', 'تجربة واضحة ومرتّبة من دون تعقيد.'],
    ],
    themeTitle: 'اختاروا الأجواء',
    themeCopy: 'اختاروا لونكم المفضّل وشوفوا المساحة كيف بتتغيّر.',
    close: 'إغلاق',
    selected: 'مُختار',
    footer: 'أحلى الحكايات بتبلّش من لَمّة.',
  },
} as const;

export function App(): JSX.Element {
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [language, setLanguage] = useState<UiLanguage>(() => {
    const deviceLanguage = typeof navigator === 'undefined' ? 'ar' : navigator.language.toLowerCase();
    return deviceLanguage.startsWith('en') ? 'en' : 'ar';
  });
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const theme = getTheme(themeId);
  const text = copy[language];

  useEffect(() => {
    let active = true;

    const hydrate = async (): Promise<void> => {
      const saved = await storageService.get<Partial<AppPreferences>>(preferencesKey);
      if (!active) return;

      if (saved !== null) {
        if (isThemeId(saved.theme)) setThemeId(saved.theme);
        if (saved.language === 'ar' || saved.language === 'en') setLanguage(saved.language);
      }
      setPreferencesReady(true);
    };

    void hydrate().catch(() => {
      if (active) setPreferencesReady(true);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    if (!preferencesReady) return;
    void storageService.set<AppPreferences>(preferencesKey, { theme: themeId, language }).catch(() => undefined);
  }, [language, preferencesReady, themeId]);

  const chooseTheme = (nextTheme: ThemeId): void => {
    setThemeId(nextTheme);
    appEvents.emit('theme:change', { themeId: nextTheme });
  };

  const toggleLanguage = (): void => {
    const nextLanguage: UiLanguage = language === 'en' ? 'ar' : 'en';
    setLanguage(nextLanguage);
    appEvents.emit('language:change', { language: nextLanguage });
  };

  return (
    <main className="app-shell" data-theme={theme.id} style={getThemeStyle(theme)} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="ambient ambient--one" aria-hidden="true" />
      <div className="ambient ambient--two" aria-hidden="true" />

      <div className="app-frame">
        <header className="topbar glass-panel">
          <a className="brand" href="#home" aria-label={APP_NAME}>
            <span className="brand-mark" aria-hidden="true"><span /></span>
            <span className="brand-copy">
              <strong>{APP_NAME}</strong>
              <small>{text.signature}</small>
            </span>
          </a>

          <div className="topbar-actions">
            <button className="language-toggle" type="button" onClick={toggleLanguage} aria-label={language === 'en' ? 'Switch language' : 'تغيير اللغة'}>
              {language === 'en' ? 'العربية' : 'EN'}
            </button>
            <button className="appearance-button" type="button" onClick={() => setThemePickerOpen((open) => !open)} aria-expanded={themePickerOpen}>
              <span className="appearance-orb" aria-hidden="true" />
              <span>{text.themeButton}</span>
              <span className="button-chevron" aria-hidden="true">⌄</span>
            </button>
          </div>
        </header>

        <section className="hero" id="home" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />{text.kicker}</p>
            <h1 id="hero-title">{text.headline}</h1>
            <p className="hero-description">{text.description}</p>
            <div className="hero-actions">
              <button className="primary-button" type="button" onClick={() => setThemePickerOpen(true)}>
                {text.primary}
                <span aria-hidden="true">{language === 'ar' ? '←' : '→'}</span>
              </button>
              <a className="text-link" href="#fable-feel">{text.secondary}<span aria-hidden="true">↗</span></a>
            </div>
            <div className="hero-footnote">
              <span className="mini-sparkle" aria-hidden="true">✳</span>
              <span>{language === 'ar' ? 'أربع ألعاب، وذكريات ما بتنعدّ.' : 'Four games. A thousand ways to remember them.'}</span>
            </div>
          </div>

          <div className="hero-visual glass-panel" aria-label={text.visualTitle}>
            <div className="visual-topline">
              <span className="visual-pill"><span className="live-dot" />{text.visualLabel}</span>
              <span className="visual-index">F / 01</span>
            </div>
            <div className="visual-art" aria-hidden="true">
              <div className="art-ring art-ring--outer" />
              <div className="art-ring art-ring--middle" />
              <div className="art-ring art-ring--inner" />
              <div className="art-core">F</div>
              <span className="art-star art-star--one">✦</span>
              <span className="art-star art-star--two">✧</span>
              <span className="art-star art-star--three">·</span>
            </div>
            <div className="visual-copy">
              <p>{text.visualCaption}</p>
              <h2>{text.visualTitle}</h2>
            </div>
            <div className="visual-bottomline">
              <span className="avatar-stack" aria-hidden="true"><i>F</i><i>+</i><i>♡</i></span>
              <span>{language === 'ar' ? 'خلّوا الباقي علينا' : 'Bring your people. We’ll bring the spark.'}</span>
            </div>
          </div>
        </section>

        {themePickerOpen && (
          <section className="theme-panel glass-panel" aria-labelledby="theme-panel-title">
            <div className="theme-panel-heading">
              <div>
                <p className="eyebrow">{language === 'ar' ? 'تفصيل صغير، فرق كبير' : 'A PERSONAL TOUCH'}</p>
                <h2 id="theme-panel-title">{text.themeTitle}</h2>
                <p>{text.themeCopy}</p>
              </div>
              <button className="close-button" type="button" onClick={() => setThemePickerOpen(false)} aria-label={text.close}>×</button>
            </div>
            <div className="theme-grid">
              {THEME_IDS.map((id) => {
                const option = THEMES[id];
                const active = id === themeId;
                const swatchStyle: CSSProperties & { '--swatch': string; '--swatch-secondary': string } = {
                  '--swatch': option.colors.accent,
                  '--swatch-secondary': option.colors.accentSecondary,
                };
                return (
                  <button
                    className={'theme-option' + (active ? ' is-active' : '')}
                    key={id}
                    type="button"
                    onClick={() => chooseTheme(id)}
                    aria-pressed={active}
                    style={swatchStyle}
                  >
                    <span className="theme-swatch" aria-hidden="true"><i /><i /></span>
                    <span className="theme-option-copy"><strong>{option.names[language]}</strong></span>
                    {active && <span className="theme-check" aria-label={text.selected}>✓</span>}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section className="feature-section" id="fable-feel" aria-labelledby="features-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{text.sectionKicker}</p>
              <h2 id="features-title">{text.sectionTitle}</h2>
            </div>
            <p>{text.sectionCopy}</p>
          </div>
          <div className="feature-grid">
            {text.features.map(([number, title, description], index) => (
              <article className="feature-card glass-panel" key={number}>
                <span className="feature-number">{number}</span>
                <span className={'feature-icon feature-icon--' + (index + 1)} aria-hidden="true">
                  {index === 0 ? '✳' : index === 1 ? '◈' : '⌁'}
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="app-footer">
          <span>FABLE <i>✳</i></span>
          <span>{text.footer}</span>
          <span className="footer-version">0.3 · THEME PREVIEW</span>
        </footer>
      </div>
    </main>
  );
}
