import { useState, type CSSProperties } from 'react';
import type { GameDefinition, Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import type { ThemeDefinition } from '@/domain/themes';
import { Brand } from '@/app/components/Brand';
import { GameArt } from '@/app/components/GameArt';
import { Icon } from '@/app/components/Icon';
import { paginateGames } from '@/app/screens/home-pagination';
import type { MessageKey } from '@/i18n/messages';
import { scoreRules } from '@/i18n/score-rules';
import { screenCopy } from '@/i18n/screen-copy';
import { formatNumber, formatPlayerRange } from '@/i18n/format';

interface Props {
  readonly games: readonly GameDefinition[];
  readonly language: Language;
  readonly copy: Record<MessageKey, string>;
  readonly theme: ThemeDefinition;
  readonly onSelect: (game: GameDefinition) => void;
  readonly onSurpriseGame: () => void;
  readonly onLanguageChange?: (language: Language) => void;
  readonly onPage: (page: 'home' | 'settings') => void;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onResetTournament: () => void;
  readonly reducedMotion: boolean;
}

export function HomeScreen({
  games,
  language,
  copy,
  theme,
  onSelect,
  onSurpriseGame,
  onLanguageChange,
  onPage,
  tournament,
  onResetTournament,
  reducedMotion,
}: Props): JSX.Element {
  const rtl = language === 'ar';
  const [catalogPage, setCatalogPage] = useState(0);
  const [catalogDirection, setCatalogDirection] = useState<1 | -1>(1);
  const { pageCount, activePage, items: visibleGames } = paginateGames(games, catalogPage, 4);

  const changeCatalogPage = (nextPage: number): void => {
    if (nextPage === activePage) return;
    setCatalogDirection(nextPage > activePage ? 1 : -1);
    setCatalogPage(nextPage);
  };

  const scrollToGames = (): void => {
    document.getElementById('home-v3-games')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <section
      className="home-screen-v3 home-reference"
      dir={rtl ? 'rtl' : 'ltr'}
      style={{ '--home-glow': theme.glow, '--home-accent': theme.accent } as unknown as CSSProperties}
    >
      <header className="home-v3-header">
        <Brand />
        <div className="home-v3-header-actions">
          <label className="home-v3-language">
            <Icon name="language" className="home-v3-language-globe"/>
            <select
              aria-label={copy.language}
              value={language}
              onChange={event => onLanguageChange?.(event.target.value as Language)}
            >
              <option value="ar">AR</option>
              <option value="en">EN</option>
              <option value="fr">FR</option>
              <option value="es">ES</option>
            </select>
            <span className="home-v3-language-chevron" aria-hidden="true">⌄</span>
          </label>
          <button type="button" className="home-v3-profile" onClick={() => onPage('settings')} aria-label={copy.settings} title={copy.settings}>
            <Icon name="profile"/>
          </button>
        </div>
      </header>

      <section className="home-v3-hero" aria-labelledby="home-v3-title">
        <img className="home-v3-world" src="/brand/nightverse-world.webp" srcSet="/brand/nightverse-world-640.webp 640w, /brand/nightverse-world.webp 1600w" sizes="100vw" alt="" aria-hidden="true" loading="eager" fetchPriority="high" decoding="async"/>
        <div className="home-v3-world-shade" aria-hidden="true"/>
        <div className="home-v3-hero-content">
          <span className="home-v3-eyebrow">{copy.homeEyebrow}</span>
          <h1 id="home-v3-title"><span>{copy.heroWelcome}</span><strong>Fable</strong></h1>
          <p>{copy.heroSubtitle}</p>
        </div>
      </section>

      <section id="home-v3-games" className="home-v3-catalog" aria-label={copy.games}>
        <div
          key={activePage}
          className="home-v3-game-grid"
          style={{ '--catalog-enter-x': ((rtl ? -1 : 1) * catalogDirection * 12) + 'px' } as unknown as CSSProperties}
        >
          {visibleGames.map((game, index) => (
            <button
              type="button"
              key={game.id}
              className="home-v3-game-card game-card"
              style={{ '--game-accent': game.accent } as unknown as CSSProperties}
              onClick={() => onSelect(game)}
              aria-label={game.name[language] + '. ' + game.tagline[language]}
            >
              <span className="home-v3-card-art">
                <GameArt gameId={game.id} priority={index < 2} sizes="(max-width: 1050px) 50vw, 25vw"/>
                <span className="home-v3-card-shade"/>
                <span className="home-v3-card-top">
                  <span className="home-v3-game-symbol"><Icon name={game.id}/></span>
                  <span className="home-v3-card-number">{formatNumber(language, activePage * 4 + index + 1, 2)}</span>
                </span>
                <span className="home-v3-card-content">
                  <strong>{game.name[language]}</strong>
                  <small>{game.tagline[language]}</small>
                  <span className="home-v3-card-meta">
                    <span className="home-v3-player-count"><Icon name="users"/>{formatPlayerRange(language, game.minPlayers, game.maxPlayers)}</span>
                    <span className="home-v3-card-arrow"><Icon name="arrow"/></span>
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>

        {games.length === 0 && <p className="home-v3-empty">{copy.noMatches}</p>}

        {pageCount > 1 && (
          <div className="home-v3-pagination" role="group" aria-label={screenCopy[language].gamePages}>
            {Array.from({ length: pageCount }, (_, index) => (
              <button
                type="button"
                key={index}
                className={activePage === index ? 'active' : ''}
                aria-label={screenCopy[language].pageLabel(index + 1)}
                aria-pressed={activePage === index}
                onClick={() => changeCatalogPage(index)}
              >
                <span/>
              </button>
            ))}
          </div>
        )}
      </section>

      <footer className="home-v3-footer">
        <div className="home-v3-footer-message">
          <span className="home-v3-footer-spark" aria-hidden="true">✦</span>
          <span><strong>{copy.goodVibes}</strong><small>{copy.goodVibesHint}</small></span>
          <button type="button" onClick={onSurpriseGame} aria-label={copy.chooseRandom}><Icon name="arrow"/></button>
        </div>
        <p className="home-v3-signature" aria-label="More Than Games">More<br/>Than Games</p>
      </footer>

      {tournament.length > 0 && (
        <section className="home-v3-scores tournament-panel" aria-label={copy.sessionScores}>
          <div className="home-v3-section-heading">
            <div>
              <span className="home-v3-section-kicker">{copy.collectionEyebrow}</span>
              <h2>{copy.sessionScores}</h2>
            </div>
            <button type="button" className="home-v3-reset" onClick={onResetTournament}>{copy.sessionScoreReset}</button>
          </div>
          <div className="home-v3-score-list">
            {tournament.map((player, index) => (
              <div key={player.playerName} className="home-v3-score-row">
                <span className="home-v3-score-rank">{String(index + 1).padStart(2, '0')}</span>
                <span className="home-v3-score-player">
                  <strong>{player.playerName}</strong>
                  <small>
                    {Object.entries(player.byGame)
                      .map(([gameId, points]) => {
                        const name = games.find(game => game.id === gameId)?.name[language] ?? gameId;
                        return name + ' ' + points;
                      })
                      .join(' · ') || screenCopy[language].noPointsYet}
                  </small>
                </span>
                <b>{player.total}</b>
              </div>
            ))}
          </div>
          <details className="home-v3-score-rules">
            <summary>{screenCopy[language].scoringExplainer}</summary>
            <ul>{scoreRules[language].map(rule => <li key={rule}>{rule}</li>)}</ul>
          </details>
        </section>
      )}

      <nav className="home-v3-nav" aria-label={screenCopy[language].mainNavigation}>
        <button type="button" className="active" aria-current="page" onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}>
          <Icon name="home"/>
          <small>{copy.home}</small>
        </button>
        <button type="button" onClick={scrollToGames}>
          <Icon name="games"/>
          <small>{copy.games}</small>
        </button>
        <button type="button" onClick={() => onPage('settings')}>
          <Icon name="settings"/>
          <small>{copy.settings}</small>
        </button>
      </nav>
    </section>
  );
}
