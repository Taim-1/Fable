import { useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { MotionStyle } from 'framer-motion';
import type { GameDefinition, Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import type { ThemeDefinition } from '@/domain/themes';
import { Brand } from '@/app/components/Brand';
import { GameArt } from '@/app/components/GameArt';
import { paginateGames } from '@/app/screens/home-pagination';
import type { MessageKey } from '@/i18n/messages';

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

const scoreRules: Record<Language, readonly string[]> = {
  ar: [
    'مافيا: ٣ نقاط لكل لاعب حي من الفريق الفائز.',
    'برا السالفة: ٢ لكل لاعب يصوّت على الدخيل عند كشفه؛ ٢ للدخيل إذا أفلت؛ و٣ إذا خمّن الكلمة بعد كشفه.',
    'مين أنا؟: ٣ نقاط للاعب إذا خمّن هويته بشكل صحيح.',
    'خمن الكلمة: نقطة لكل كلمة صحيحة.',
    'التمثيل الصامت: نقطة للإجابة الصحيحة، وتزداد مكافأة الاستمرارية حتى ٣ نقاط للدور.',
    'مين الأغلب؟: اللاعب الوحيد صاحب أعلى عدد أصوات يحصل على عدد أصواته نقاطاً؛ التعادل بلا نقاط.',
    'سلسلة الكلمات: نقطة لكل كلمة صحيحة وصالحة.',
    'ارسم وخمّن: نقطة للرسام إذا خمنت المجموعة الرسمة.',
  ],
  en: [
    'Mafia: 3 points for each surviving member of the winning team.',
    'Outside the Story: 2 for each correct vote when the outsider is caught; 2 for the outsider if they escape; 3 if they guess the word after being caught.',
    'Who Am I?: 3 points when the identity player guesses correctly.',
    'Guess the Word: 1 point per correct word.',
    'Charades: 1 point for a correct act, rising to 3 points for a continuing streak.',
    'Most Likely To: the sole top-voted player earns their vote count; ties earn no points.',
    'Word Chain: 1 point per valid word.',
    'Draw & Guess: 1 point for the artist when the group guesses correctly.',
  ],
  fr: [
    'Mafia : 3 points pour chaque membre encore en vie de l’équipe gagnante.',
    'Hors sujet : 2 points par vote correct si l’intrus est trouvé ; 2 pour l’intrus s’il s’échappe ; 3 s’il devine le mot après avoir été trouvé.',
    'Qui suis-je ? : 3 points si le joueur devine correctement son identité.',
    'Devine le mot : 1 point par mot correct.',
    'Mimes : 1 point par bonne réponse, jusqu’à 3 points grâce à une série continue.',
    'Qui est le plus susceptible ? : le seul joueur en tête reçoit son nombre de votes ; égalité = 0 point.',
    'Chaîne de mots : 1 point par mot valide.',
    'Dessine et devine : 1 point pour l’artiste si le groupe devine.',
  ],
  es: [
    'Mafia: 3 puntos para cada miembro vivo del equipo ganador.',
    'Fuera de tema: 2 por cada voto correcto si descubren al infiltrado; 2 para el infiltrado si escapa; 3 si adivina la palabra después de ser descubierto.',
    '¿Quién soy?: 3 puntos si el jugador adivina su identidad.',
    'Adivina la palabra: 1 punto por palabra correcta.',
    'Mímica: 1 punto por acierto, hasta 3 puntos al mantener una racha.',
    '¿Quién es más probable?: el único jugador con más votos recibe tantos puntos como votos; empate = 0.',
    'Cadena de palabras: 1 punto por palabra válida.',
    'Dibuja y adivina: 1 punto para quien dibuja si el grupo acierta.',
  ],
};

function ArrowIcon(): JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function SettingsIcon(): JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.1"/><path d="m19.2 14.8.8.6-1.6 2.8-1-.5a6.8 6.8 0 0 1-1.6.9l-.2 1.2H8.5l-.2-1.2a6.8 6.8 0 0 1-1.6-.9l-1 .5-1.6-2.8.8-.6a7 7 0 0 1 0-1.9l-.8-.6 1.6-2.8 1 .5a6.8 6.8 0 0 1 1.6-.9l.2-1.2h7.1l.2 1.2a6.8 6.8 0 0 1 1.6.9l1-.5 1.6 2.8-.8.6a7 7 0 0 1 0 1.9Z"/></svg>;
}


function UsersIcon(): JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM16 4.3a3.5 3.5 0 0 1 0 6.7M17 15h.5a3.5 3.5 0 0 1 3.5 3.5V20"/></svg>;
}

function GameSymbol({ gameId }: { readonly gameId: GameDefinition['id'] }): JSX.Element {
  switch (gameId) {
    case 'mafia':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 21c1.7-5.1 5.3-7.7 11-7.7 5.4 0 9 2.5 11 7.7H5Z"/><path d="M9 13.5c1.1-4.9 3.5-7.3 7-7.3s5.9 2.4 7 7.3M3.5 23.5h25"/></svg>;
    case 'outside':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11.5"/><path d="m20.6 11.4-3 7.7-7.7 3 3-7.7 7.7-3Z"/><path d="m16 3 1.3 2.2M29 16l-2.2 1.3"/></svg>;
    case 'who':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="14" cy="10" r="5"/><path d="M4.5 27c.5-6 3.6-9 9.5-9 4.1 0 6.9 1.6 8.3 4.8M24 8.5c.3-2.3 1.7-3.5 4-3.5 2.2 0 3.6 1.4 3.6 3.3 0 1.5-.8 2.2-2.4 3.4-1.4 1-2 1.8-2 3.3M27 21.5h.1"/></svg>;
    case 'word':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4.5a9 9 0 0 0-5.8 15.9c1 .8 1.5 1.7 1.7 3.1h8.2c.2-1.4.7-2.3 1.7-3.1A9 9 0 0 0 16 4.5Z"/><path d="M12.5 27h7M13.5 30h5M16 9v7M12.5 12.5H19.5"/></svg>;
    case 'charades':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 8.5h11.5v13H4zM16.5 8.5H28v13H16.5z"/><path d="M8 13h.1M11 13h.1M7 17c1.5 1.5 3 1.5 4.5 0M20 13h.1M23 13h.1M19 17c1.5 1.5 3 1.5 4.5 0"/></svg>;
    case 'most-likely':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="8" cy="10" r="3"/><circle cx="24" cy="10" r="3"/><circle cx="16" cy="7" r="3"/><path d="M2.5 25c.3-5 2.1-7.5 5.5-7.5 2.1 0 3.5.8 4.4 2.5M19.6 20c.9-1.7 2.3-2.5 4.4-2.5 3.4 0 5.2 2.5 5.5 7.5M10.5 27c.3-6.1 2.1-9.2 5.5-9.2s5.2 3.1 5.5 9.2Z"/></svg>;
    case 'word-chain':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12.5 20.5 9 24a5 5 0 0 1-7-7l5-5a5 5 0 0 1 7 0M19.5 11.5 23 8a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7 0M10 22l12-12"/></svg>;
    case 'draw':
      return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="m6 22 13-13 5 5-13 13H6v-5ZM17.5 10.5l3-3a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3l-3 3M5 5h8M5 9h5"/></svg>;
  }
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
            <svg className="home-v3-language-globe" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9"/>
              <path d="M3.5 12h17M12 3c2.3 2.5 3.4 5.5 3.4 9S14.3 18.5 12 21M12 3C9.7 5.5 8.6 8.5 8.6 12s1.1 6.5 3.4 9"/>
            </svg>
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
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="7.5" r="3.5" fill="currentColor" stroke="none"/>
              <path d="M5 20c.4-4.1 2.7-6.2 7-6.2s6.6 2.1 7 6.2" fill="currentColor" stroke="none"/>
            </svg>
          </button>
        </div>
      </header>

      <section className="home-v3-hero" aria-labelledby="home-v3-title">
        <img className="home-v3-world" src="/brand/nightverse-world.webp" alt="" aria-hidden="true" loading="eager" decoding="async"/>
        <div className="home-v3-world-shade" aria-hidden="true"/>
        <div className="home-v3-hero-content">
          <span className="home-v3-eyebrow">{copy.homeEyebrow}</span>
          <h1 id="home-v3-title"><span>{copy.heroWelcome}</span><strong>Fable</strong></h1>
          <p>{copy.heroSubtitle}</p>
        </div>
      </section>

      <section id="home-v3-games" className="home-v3-catalog" aria-label={copy.games}>
        <AnimatePresence initial={false} mode="wait" custom={catalogDirection}>
          <motion.div
            key={activePage}
            className="home-v3-game-grid"
            custom={catalogDirection}
            variants={{
              enter: (direction: number) => ({ opacity: 0, x: direction * 18 }),
              center: { opacity: 1, x: 0 },
              exit: (direction: number) => ({ opacity: 0, x: direction * -18 }),
            }}
            initial={reducedMotion ? false : "enter"}
            animate="center"
            exit={reducedMotion ? undefined : "exit"}
            transition={{ duration: reducedMotion ? 0 : .24, ease: [.22, .68, 0, 1] }}
          >
          {visibleGames.map((game, index) => (
            <motion.button
              type="button"
              key={game.id}
              className="home-v3-game-card game-card"
              style={{ '--game-accent': game.accent } as MotionStyle}
              onClick={() => onSelect(game)}
              aria-label={game.name[language] + '. ' + game.tagline[language]}
              whileTap={reducedMotion ? undefined : { scale: .99 }}
            >
              <span className="home-v3-card-art">
                <GameArt gameId={game.id} priority/>
                <span className="home-v3-card-shade"/>
                <span className="home-v3-card-top">
                  <span className="home-v3-game-symbol"><GameSymbol gameId={game.id}/></span>
                  <span className="home-v3-card-number">{String(activePage * 4 + index + 1).padStart(2, '0')}</span>
                </span>
                <span className="home-v3-card-content">
                  <strong>{game.name[language]}</strong>
                  <small>{game.description[language]}</small>
                  <span className="home-v3-card-meta">
                    <span className="home-v3-player-count"><UsersIcon/>{game.minPlayers}–{game.maxPlayers} {copy.playersLabel}</span>
                    <span className="home-v3-card-arrow"><ArrowIcon/></span>
                  </span>
                </span>
              </span>
            </motion.button>
          ))}
          </motion.div>
        </AnimatePresence>

        {games.length === 0 && <p className="home-v3-empty">{copy.noMatches}</p>}

        {pageCount > 1 && (
          <div className="home-v3-pagination" role="group" aria-label={language === 'ar' ? 'صفحات الألعاب' : language === 'fr' ? 'Pages des jeux' : language === 'es' ? 'Páginas de juegos' : 'Game pages'}>
            {Array.from({ length: pageCount }, (_, index) => (
              <button
                type="button"
                key={index}
                className={activePage === index ? 'active' : ''}
                aria-label={language === 'ar' ? `الصفحة ${index + 1}` : language === 'fr' ? `Page ${index + 1}` : language === 'es' ? `Página ${index + 1}` : `Page ${index + 1}`}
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
          <button type="button" onClick={onSurpriseGame} aria-label={copy.chooseRandom}><ArrowIcon/></button>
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
              <motion.div
                key={player.playerName}
                className="home-v3-score-row"
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : .18, delay: reducedMotion ? 0 : Math.min(index * .025, .14) }}
              >
                <span className="home-v3-score-rank">{String(index + 1).padStart(2, '0')}</span>
                <span className="home-v3-score-player">
                  <strong>{player.playerName}</strong>
                  <small>
                    {Object.entries(player.byGame)
                      .map(([gameId, points]) => {
                        const name = games.find(game => game.id === gameId)?.name[language] ?? gameId;
                        return name + ' ' + points;
                      })
                      .join(' · ') || (language === 'ar' ? 'لم يحرز نقاطاً بعد' : 'No points yet')}
                  </small>
                </span>
                <b>{player.total}</b>
              </motion.div>
            ))}
          </div>
          <details className="home-v3-score-rules">
            <summary>{language === 'ar' ? 'كيف تُحتسب النقاط؟' : language === 'fr' ? 'Comment les points sont-ils calculés ?' : language === 'es' ? '¿Cómo se calculan los puntos?' : 'How are points scored?'}</summary>
            <ul>{scoreRules[language].map(rule => <li key={rule}>{rule}</li>)}</ul>
          </details>
        </section>
      )}

      <nav className="home-v3-nav" aria-label={language === 'ar' ? 'التنقل الرئيسي' : language === 'fr' ? 'Navigation principale' : language === 'es' ? 'Navegación principal' : 'Main navigation'}>
        <button type="button" className="active" aria-current="page" onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3.5 10 8.5-7 8.5 7v10.5H14v-6h-4v6H3.5Z"/></svg>
          <small>{copy.home}</small>
        </button>
        <button type="button" onClick={scrollToGames}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7.5h12a3 3 0 0 1 2.8 2l1.2 4.4a2.4 2.4 0 0 1-3.8 2.5l-2.1-1.7H7.9l-2.1 1.7A2.4 2.4 0 0 1 2 13.9L3.2 9.5a3 3 0 0 1 2.8-2Z"/><path d="M8 10v4M6 12h4M16.5 11.5h.1M18.5 13.5h.1"/></svg>
          <small>{copy.games}</small>
        </button>
        <button type="button" onClick={() => onPage('settings')}>
          <SettingsIcon/>
          <small>{copy.settings}</small>
        </button>
      </nav>
    </section>
  );
}
