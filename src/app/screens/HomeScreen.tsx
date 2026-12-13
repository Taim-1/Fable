import { useState, type CSSProperties } from 'react';
import type { GameDefinition, Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import type { ThemeDefinition } from '@/domain/themes';
import { Brand } from '@/app/components/Brand';
import { GameArt } from '@/app/components/GameArt';
import { Icon } from '@/app/components/Icon';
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
        <img className="home-v3-world" src="/brand/nightverse-world.webp" alt="" aria-hidden="true" loading="eager" decoding="async"/>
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
                <GameArt gameId={game.id} priority={index < 2}/>
                <span className="home-v3-card-shade"/>
                <span className="home-v3-card-top">
                  <span className="home-v3-game-symbol"><Icon name={game.id}/></span>
                  <span className="home-v3-card-number">{String(activePage * 4 + index + 1).padStart(2, '0')}</span>
                </span>
                <span className="home-v3-card-content">
                  <strong>{game.name[language]}</strong>
                  <small>{game.tagline[language]}</small>
                  <span className="home-v3-card-meta">
                    <span className="home-v3-player-count"><Icon name="users"/>{game.minPlayers}–{game.maxPlayers} {copy.playersLabel}</span>
                    <span className="home-v3-card-arrow"><Icon name="arrow"/></span>
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>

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
                      .join(' · ') || (language === 'ar' ? 'لم يحرز نقاطاً بعد' : 'No points yet')}
                  </small>
                </span>
                <b>{player.total}</b>
              </div>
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
