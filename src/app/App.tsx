import { useEffect, type CSSProperties, type JSX } from 'react';
import { APP_NAME, APP_VERSION } from '@/constants/app';
import { storageService } from '@/services/storage/storage-service';
import { useLocalization } from '@/hooks/use-localization';
import { useNavigation } from '@/hooks/use-navigation';
import { useTheme } from '@/hooks/use-theme';
import { getThemeStyle, isThemeId, THEME_IDS, THEMES, type ThemeId } from '@/theme/theme';
import { isLocaleLanguage, type LocaleLanguage } from '@/types/localization';

interface AppPreferences {
  readonly theme?: ThemeId;
  readonly language?: LocaleLanguage;
}

const preferencesKey = storageService.keyFor('settings', 'appearance');
const LANGUAGE_CYCLE: readonly LocaleLanguage[] = ['en', 'ar', 'fr', 'es'];

export function App(): JSX.Element {
  const { themeId, theme, initialized: themeInitialized, initialize: initializeTheme, setTheme: updateTheme } = useTheme();
  const {
    language,
    direction,
    initialized: localizationInitialized,
    initialize: initializeLocalization,
    setLanguage: updateLanguage,
    t,
  } = useLocalization();
  const {
    modalStack,
    initialized: navigationInitialized,
    initialize: initializeNavigation,
    presentModal,
    dismissModal,
  } = useNavigation();
  const themePickerOpen = modalStack[modalStack.length - 1]?.modalId === 'theme-picker';

  const text = {
    signature: t('brand.signature'),
    themeButton: t('theme.button'),
    kicker: t('home.kicker'),
    headline: t('home.headline'),
    description: t('home.description'),
    primary: t('home.chooseAtmosphere'),
    secondary: t('home.discover'),
    footnote: t('home.footnote'),
    visualLabel: t('home.visualLabel'),
    visualTitle: t('home.visualTitle'),
    visualCaption: t('home.visualCaption'),
    visualIndex: t('home.visualIndex'),
    visualBottom: t('home.visualBottom'),
    sectionKicker: t('home.sectionKicker'),
    sectionTitle: t('home.sectionTitle'),
    sectionCopy: t('home.sectionCopy'),
    features: [
      { number: '01', title: t('home.features.together.title'), description: t('home.features.together.description') },
      { number: '02', title: t('home.features.personal.title'), description: t('home.features.personal.description') },
      { number: '03', title: t('home.features.simple.title'), description: t('home.features.simple.description') },
    ],
    themeTitle: t('theme.selectionTitle'),
    themeCopy: t('theme.selectionDescription'),
    personalTouch: t('theme.personalTouch'),
    close: t('theme.close'),
    selected: t('theme.selected'),
    switchLanguage: t('language.switch'),
    nextLanguage: t('language.next'),
    footer: t('footer.tagline'),
    footerVersion: t('footer.version'),
  };

  useEffect(() => {
    let active = true;

    const hydrate = async (): Promise<void> => {
      const saved = await storageService.get<Partial<AppPreferences>>(preferencesKey);
      const fallbackTheme = saved !== null && isThemeId(saved.theme) ? saved.theme : undefined;
      const fallbackLanguage = saved !== null && isLocaleLanguage(saved.language) ? saved.language : undefined;

      await Promise.all([
        initializeTheme(fallbackTheme),
        initializeLocalization(fallbackLanguage),
        initializeNavigation(),
      ]);
      if (!active) return;

      if (saved !== null) await storageService.remove(preferencesKey);
    };

    void hydrate().catch(() => undefined);

    return () => {
      active = false;
    };
  }, [initializeLocalization, initializeNavigation, initializeTheme]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [direction, language]);

  const openThemePicker = (): void => {
    if (modalStack[modalStack.length - 1]?.modalId !== 'theme-picker') {
      presentModal('theme-picker');
    }
  };

  const closeThemePicker = (): void => {
    if (themePickerOpen) dismissModal();
  };

  const chooseTheme = (nextTheme: ThemeId): void => {
    void updateTheme(nextTheme);
  };

  const cycleLanguage = (): void => {
    const currentIndex = LANGUAGE_CYCLE.indexOf(language);
    const nextLanguage = LANGUAGE_CYCLE[(currentIndex + 1) % LANGUAGE_CYCLE.length] ?? 'en';
    void updateLanguage(nextLanguage);
  };

  if (!themeInitialized || !localizationInitialized || !navigationInitialized) {
    return (
      <main
        className="app-shell app-shell--boot"
        data-theme={theme.id}
        style={getThemeStyle(theme)}
        dir="ltr"
        aria-busy="true"
        aria-label={APP_NAME}
      >
        <div className="boot-orbit" aria-hidden="true">
          <span className="boot-orbit__ring boot-orbit__ring--outer" />
          <span className="boot-orbit__ring boot-orbit__ring--inner" />
          <span className="boot-orbit__core">F</span>
        </div>
        <div className="boot-wordmark">{APP_NAME}</div>
        <div className="boot-progress" aria-hidden="true"><span /></div>
      </main>
    );
  }

  return (
    <main className="app-shell" data-theme={theme.id} style={getThemeStyle(theme)} dir={direction}>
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
            <button className="language-toggle" type="button" onClick={cycleLanguage} aria-label={text.switchLanguage}>
              {text.nextLanguage}
            </button>
            <button className="appearance-button" type="button" onClick={() => themePickerOpen ? closeThemePicker() : openThemePicker()} aria-expanded={themePickerOpen}>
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
              <button className="primary-button" type="button" onClick={openThemePicker}>
                {text.primary}
                <span className="button-arrow" aria-hidden="true">→</span>
              </button>
              <a className="text-link" href="#fable-feel">{text.secondary}<span aria-hidden="true">↗</span></a>
            </div>
            <div className="hero-footnote">
              <span className="mini-sparkle" aria-hidden="true">✳</span>
              <span>{text.footnote}</span>
            </div>
          </div>

          <div className="hero-visual glass-panel" aria-label={text.visualTitle}>
            <div className="visual-topline">
              <span className="visual-pill"><span className="live-dot" />{text.visualLabel}</span>
              <span className="visual-index">{text.visualIndex}</span>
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
              <span>{text.visualBottom}</span>
            </div>
          </div>
        </section>

        {themePickerOpen && (
          <section className="theme-panel glass-panel" aria-labelledby="theme-panel-title">
            <div className="theme-panel-heading">
              <div>
                <p className="eyebrow">{text.personalTouch}</p>
                <h2 id="theme-panel-title">{text.themeTitle}</h2>
                <p>{text.themeCopy}</p>
              </div>
              <button className="close-button" type="button" onClick={closeThemePicker} aria-label={text.close}>×</button>
            </div>
            <div className="theme-grid">
              {THEME_IDS.map((id) => {
                const option = THEMES[id];
                const active = id === themeId;
                const swatchStyle: CSSProperties & { '--swatch': string; '--swatch-secondary': string } = {
                  '--swatch': option.colors.primary,
                  '--swatch-secondary': option.colors.secondary,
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
                    <span className="theme-option-copy"><strong>{t('themes.' + id)}</strong></span>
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
            {text.features.map(({ number, title, description }, index) => (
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
          <span className="footer-version">{APP_VERSION} · {text.footerVersion}</span>
        </footer>
      </div>
    </main>
  );
}
