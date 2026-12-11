import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import type { MotionStyle } from 'framer-motion';
import type { GameDefinition, Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import type { ThemeDefinition } from '@/domain/themes';
import { Brand } from '@/app/components/Brand';
import { GameArt } from '@/app/components/GameArt';
import type { MessageKey } from '@/i18n/messages';

interface Props {
  readonly games: readonly GameDefinition[];
  readonly language: Language;
  readonly copy: Record<MessageKey, string>;
  readonly theme: ThemeDefinition;
  readonly query: string;
  readonly onQuery: (value: string) => void;
  readonly onSelect: (game: GameDefinition) => void;
  readonly onSurpriseGame: () => void;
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

const surpriseLabel: Record<Language, string> = {
  ar: 'اختاروا لنا لعبة',
  en: 'Pick a game for us',
  fr: 'Choisir un jeu au hasard',
  es: 'Elegir un juego al azar',
};

const introDescription: Record<Language, string> = {
  ar: 'اختاروا لعبة، مرّروا الهاتف، وابدؤوا التحدّي.',
  en: 'Choose a game, pass the phone around, and play.',
  fr: 'Choisissez un jeu, faites passer le téléphone et jouez.',
  es: 'Elegid un juego, pasaos el teléfono y empezad.',
};

const collectionLabel: Record<Language, string> = {
  ar: 'ثماني ألعاب · جهاز واحد',
  en: 'EIGHT GAMES · ONE DEVICE',
  fr: 'HUIT JEUX · UN APPAREIL',
  es: 'OCHO JUEGOS · UN DISPOSITIVO',
};

export function HomeScreen({
  games,
  language,
  copy,
  theme,
  query,
  onQuery,
  onSelect,
  onSurpriseGame,
  onPage,
  tournament,
  onResetTournament,
  reducedMotion,
}: Props): JSX.Element {
  const rtl = language === 'ar';
  const filtered = games.filter(game =>
    [game.name[language], game.tagline[language], game.description[language]]
      .join(' ')
      .toLocaleLowerCase(language)
      .includes(query.toLocaleLowerCase(language)),
  );

  return (
    <motion.section
      className="home-v2"
      dir={rtl ? 'rtl' : 'ltr'}
      style={{ '--home-glow': theme.glow } as CSSProperties}
      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : .24, ease: [.22, .68, 0, 1] }}
    >
      <header className="home-v2-header">
        <Brand />
        <div className="home-v2-header-actions">
          <span className="home-v2-offline">
            <i aria-hidden="true" />
            {copy.offline}
          </span>
          <button
            type="button"
            className="home-v2-settings"
            onClick={() => onPage('settings')}
            aria-label={copy.settings}
            title={copy.settings}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z" />
              <path d="m19.1 13.8 1.1.8-1.6 2.8-1.3-.6a7.7 7.7 0 0 1-1.8 1l-.2 1.4H8.7l-.2-1.4a7.7 7.7 0 0 1-1.8-1l-1.3.6-1.6-2.8 1.1-.8a7.4 7.4 0 0 1 0-2l-1.1-.8 1.6-2.8 1.3.6a7.7 7.7 0 0 1 1.8-1l.2-1.4h6.6l.2 1.4a7.7 7.7 0 0 1 1.8 1l1.3-.6 1.6 2.8-1.1.8a7.4 7.4 0 0 1 0 2Z" />
            </svg>
          </button>
        </div>
      </header>

      <section className="home-v2-hero" aria-labelledby="home-v2-title">
        <div className="home-v2-hero-copy">
          <span className="home-v2-kicker">{collectionLabel[language]}</span>
          <h1 id="home-v2-title">{copy.tagline}</h1>
          <p>{introDescription[language]}</p>
          <button type="button" className="home-v2-cta" onClick={onSurpriseGame}>
            <span>{surpriseLabel[language]}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h13M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        <div className="home-v2-hero-count" aria-hidden="true">
          <strong>{String(games.length).padStart(2, '0')}</strong>
          <span>{language === 'ar' ? 'ألعاب' : language === 'fr' ? 'JEUX' : language === 'es' ? 'JUEGOS' : 'GAMES'}</span>
          <i />
        </div>
      </section>

      {tournament.length > 0 && (
        <section className="tournament-panel home-v2-tournament">
          <div className="section-heading tournament-heading">
            <div>
              <span className="eyebrow">
                {language === 'ar' ? 'ترتيب ليلة اللعب' : language === 'fr' ? 'CLASSEMENT DE LA SESSION' : language === 'es' ? 'CLASIFICACIÓN DE LA SESIÓN' : 'GAME NIGHT STANDINGS'}
              </span>
              <h2>
                {language === 'ar' ? 'نتائج الجلسة' : language === 'fr' ? 'Scores de la session' : language === 'es' ? 'Puntuaciones de la sesión' : 'Session scores'}
              </h2>
            </div>
            <button type="button" className="text-button" onClick={onResetTournament}>
              {language === 'ar' ? 'تصفير' : language === 'fr' ? 'Réinitialiser' : language === 'es' ? 'Reiniciar' : 'Reset'}
            </button>
          </div>
          <div className="tournament-ranking">
            {tournament.map((player, index) => (
              <motion.div
                layout={!reducedMotion}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : .18, delay: reducedMotion ? 0 : Math.min(index * .025, .15) }}
                className="tournament-row"
                key={player.playerName}
              >
                <span className="tournament-rank">{String(index + 1).padStart(2, '0')}</span>
                <span className="tournament-player-copy">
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
                <motion.b
                  key={player.total}
                  initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reducedMotion ? 0 : .16 }}
                >
                  {player.total}
                </motion.b>
              </motion.div>
            ))}
          </div>
          <p className="tournament-note">
            {language === 'ar'
              ? 'النقاط بتبقى خلال جلسة اللعب وبين الألعاب، وبتبدأ من الصفر بعد إغلاق التطبيق نهائياً.'
              : language === 'fr'
                ? 'Les scores restent pendant la session et entre les jeux. Ils repartent à zéro après la fermeture complète de l’application.'
                : language === 'es'
                  ? 'Las puntuaciones se mantienen durante la sesión y entre juegos. Se reinician al cerrar la aplicación por completo.'
                  : 'Scores carry across games during this session and reset after the app is fully closed.'}
          </p>
          <details className="score-rules">
            <summary>
              {language === 'ar' ? 'كيف تُحتسب النقاط؟' : language === 'fr' ? 'Comment les points sont-ils calculés ?' : language === 'es' ? '¿Cómo se calculan los puntos?' : 'How are points scored?'}
            </summary>
            <ul>{scoreRules[language].map(rule => <li key={rule}>{rule}</li>)}</ul>
          </details>
        </section>
      )}

      <section className="home-v2-collection" aria-labelledby="home-v2-games">
        <div className="home-v2-section-heading">
          <div>
            <span className="home-v2-kicker">{language === 'ar' ? 'ليلة اللعب' : language === 'fr' ? 'SOIRÉE JEUX' : language === 'es' ? 'NOCHE DE JUEGOS' : 'GAME NIGHT'}</span>
            <h2 id="home-v2-games">{copy.games}</h2>
            <p>{copy.subtitle}</p>
          </div>
          <span className="home-v2-count">
            <strong>{String(filtered.length).padStart(2, '0')}</strong>
            <small>/ {String(games.length).padStart(2, '0')}</small>
          </span>
        </div>

        <label className="home-v2-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            value={query}
            onChange={event => onQuery(event.target.value)}
            placeholder={copy.search}
            aria-label={copy.search}
          />
          {query && (
            <button type="button" onClick={() => onQuery('')} aria-label={language === 'ar' ? 'مسح البحث' : language === 'fr' ? 'Effacer la recherche' : language === 'es' ? 'Borrar búsqueda' : 'Clear search'}>
              ×
            </button>
          )}
        </label>

        <div className="home-v2-game-grid">
          {filtered.map((game, index) => (
            <motion.button
              type="button"
              key={game.id}
              className="home-v2-game-card"
              style={{ '--game-accent': game.accent } as MotionStyle}
              onClick={() => onSelect(game)}
              aria-label={game.name[language] + '. ' + game.tagline[language]}
              initial={reducedMotion ? false : { opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={reducedMotion ? undefined : { scale: .985 }}
              transition={{ duration: reducedMotion ? 0 : .2, delay: reducedMotion ? 0 : Math.min(index * .025, .16) }}
            >
              <span className="home-v2-card-art">
                <GameArt gameId={game.id} />
                <span className="home-v2-card-index">{String(games.indexOf(game) + 1).padStart(2, '0')}</span>
              </span>
              <span className="home-v2-card-body">
                <span className="home-v2-card-copy">
                  <strong>{game.name[language]}</strong>
                  <small>{game.tagline[language]}</small>
                </span>
                <span className="home-v2-card-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M6 18 18 6M7 6h11v11" /></svg>
                </span>
              </span>
            </motion.button>
          ))}
        </div>

        {filtered.length === 0 && <p className="home-v2-empty">{copy.noMatches}</p>}
      </section>

      <nav className="home-v2-nav" aria-label={language === 'ar' ? 'التنقل الرئيسي' : language === 'fr' ? 'Navigation principale' : language === 'es' ? 'Navegación principal' : 'Main navigation'}>
        <button type="button" className="active" aria-current="page" onClick={() => onPage('home')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3.5 10 8.5-7 8.5 7v10.5H14v-6h-4v6H3.5Z" /></svg>
          <small>{copy.home}</small>
        </button>
        <button type="button" onClick={() => onPage('settings')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="m19 13.5.8.6-1.6 2.8-1-.5a6.8 6.8 0 0 1-1.6.9l-.2 1.2H8.6l-.2-1.2a6.8 6.8 0 0 1-1.6-.9l-1 .5-1.6-2.8.8-.6a7 7 0 0 1 0-1.9l-.8-.6 1.6-2.8 1 .5a6.8 6.8 0 0 1 1.6-.9l.2-1.2h6.8l.2 1.2a6.8 6.8 0 0 1 1.6.9l1-.5 1.6 2.8-.8.6a7 7 0 0 1 0 1.9Z" /></svg>
          <small>{copy.settings}</small>
        </button>
      </nav>
    </motion.section>
  );
}
