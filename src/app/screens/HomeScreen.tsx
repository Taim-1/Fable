import { motion } from 'framer-motion';
import type { MotionStyle } from 'framer-motion';
import type { GameDefinition, Language } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import type { ThemeDefinition } from '@/domain/themes';
import { Brand } from '@/app/components/Brand';
import { GameArt } from '@/app/components/GameArt';
import type { MessageKey } from '@/i18n/messages';

interface Props {
  readonly games:readonly GameDefinition[];
  readonly language:Language;
  readonly copy:Record<MessageKey,string>;
  readonly theme:ThemeDefinition;
  readonly query:string;
  readonly onQuery:(value:string)=>void;
  readonly onSelect:(game:GameDefinition)=>void;
  readonly onSurpriseGame:()=>void;
  readonly onPage:(page:'home'|'settings')=>void;
  readonly tournament:readonly PlayerTournamentScore[];
  readonly onResetTournament:()=>void;
  readonly reducedMotion:boolean;
}


const scoreRules:Record<Language,readonly string[]> = {
 ar:['مافيا: ٣ نقاط لكل لاعب حي من الفريق الفائز.','برا السالفة: ٢ لكل لاعب يصوّت على الدخيل عند كشفه؛ ٢ للدخيل إذا أفلت؛ و٣ إذا خمّن الكلمة بعد كشفه.','مين أنا؟: ٣ نقاط للاعب إذا خمّن هويته بشكل صحيح.','خمن الكلمة: نقطة لكل كلمة صحيحة.','التمثيل الصامت: نقطة للإجابة الصحيحة، وتزداد مكافأة الاستمرارية حتى ٣ نقاط للدور.','مين الأغلب؟: اللاعب الوحيد صاحب أعلى عدد أصوات يحصل على عدد أصواته نقاطاً؛ التعادل بلا نقاط.','سلسلة الكلمات: نقطة لكل كلمة صحيحة وصالحة.','ارسم وخمّن: نقطة للرسام إذا خمنت المجموعة الرسمة.'],
 en:['Mafia: 3 points for each surviving member of the winning team.','Outside the Story: 2 for each correct vote when the outsider is caught; 2 for the outsider if they escape; 3 if they guess the word after being caught.','Who Am I?: 3 points when the identity player guesses correctly.','Guess the Word: 1 point per correct word.','Charades: 1 point for a correct act, rising to 3 points for a continuing streak.','Most Likely To: the sole top-voted player earns their vote count; ties earn no points.','Word Chain: 1 point per valid word.','Draw & Guess: 1 point for the artist when the group guesses correctly.'],
 fr:['Mafia : 3 points pour chaque membre encore en vie de l’équipe gagnante.','Hors sujet : 2 points par vote correct si l’intrus est trouvé ; 2 pour l’intrus s’il s’échappe ; 3 s’il devine le mot après avoir été trouvé.','Qui suis-je ? : 3 points si le joueur devine correctement son identité.','Devine le mot : 1 point par mot correct.','Mimes : 1 point par bonne réponse, jusqu’à 3 points grâce à une série continue.','Qui est le plus susceptible ? : le seul joueur en tête reçoit son nombre de votes ; égalité = 0 point.','Chaîne de mots : 1 point par mot valide.','Dessine et devine : 1 point pour l’artiste si le groupe devine.'],
 es:['Mafia: 3 puntos para cada miembro vivo del equipo ganador.','Fuera de tema: 2 por cada voto correcto si descubren al infiltrado; 2 para el infiltrado si escapa; 3 si adivina la palabra después de ser descubierto.','¿Quién soy?: 3 puntos si el jugador adivina su identidad.','Adivina la palabra: 1 punto por palabra correcta.','Mímica: 1 punto por acierto, hasta 3 puntos al mantener una racha.','¿Quién es más probable?: el único jugador con más votos recibe tantos puntos como votos; empate = 0.','Cadena de palabras: 1 punto por palabra válida.','Dibuja y adivina: 1 punto para quien dibuja si el grupo acierta.'],
};

export function HomeScreen({games,language,copy,theme,query,onQuery,onSelect,onSurpriseGame,onPage,tournament,onResetTournament,reducedMotion}:Props):JSX.Element {
  const rtl=language==='ar';
  const surpriseLabel=language==='ar'?'اختاروا لنا لعبة':language==='fr'?'Choisir un jeu au hasard':language==='es'?'Elegir un juego al azar':'Surprise us';
  const collectionLabel=language==='ar'?'مجموعة FABLE':language==='fr'?'LA COLLECTION FABLE':language==='es'?'LA COLECCIÓN FABLE':'THE FABLE COLLECTION';
  const worldLabel=language==='ar'?'عالم من الألعاب والقصص':language==='fr'?'UN MONDE DE JEUX ET D’HISTOIRES':language==='es'?'UN MUNDO DE JUEGOS E HISTORIAS':'A WORLD OF GAMES & STORIES';
  const originalGameLabel=language==='ar'?'من ألعاب FABLE':language==='fr'?'JEU FABLE':language==='es'?'JUEGO FABLE':'FABLE ORIGINAL';
  const filtered=games.filter(game=>
    [game.name[language],game.tagline[language],game.description[language]]
      .join(' ').toLocaleLowerCase(language).includes(query.toLocaleLowerCase(language)),
  );
  return (
    <motion.section className="home-screen" initial={reducedMotion?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:reducedMotion?0:.38,ease:[.22,.68,0,1]}}>
      <header className="topbar">
        <Brand/>
        <div className="topbar-actions">
          <span className="offline-chip"><i/><span>{copy.offline}</span></span>
          <button className="round-icon-button" onClick={()=>onPage('settings')} aria-label={copy.settings}>
            <svg viewBox="0 0 24 24" className="ui-icon"><circle cx="12" cy="12" r="3.2"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9.8v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-.8l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-.8-2.9h-.2a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 .8-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-.8v-.2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9.8l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 .8 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-.8 2.9Z"/></svg>
          </button>
        </div>
      </header>

      <section className="hero-panel" style={{'--hero-glow':theme.glow} as React.CSSProperties}>
        <div className="hero-cosmos"/>
        <img className="hero-artwork" src="/brand/fable-hero-art.svg" alt="" aria-hidden="true" loading="eager" decoding="async"/>
        <div className="hero-brand">
          <Brand compact/>
        </div>
        <p className="hero-tagline">{copy.tagline}</p>
        <div className="hero-feature-row">
          <span><i className="feature-mark feature-mark--offline"/>{copy.offline}</span>
          <b/>
          <span><i className="feature-mark feature-mark--games"/>8 {language==='ar'?'ألعاب':language==='fr'?'JEUX':language==='es'?'JUEGOS':'GAMES'}</span>
        </div>
        <span className="hero-caption">{collectionLabel}</span>
      </section>

      {tournament.length > 0 && <section className="tournament-panel">
        <div className="section-heading tournament-heading">
          <div><span className="eyebrow">{language === 'ar' ? 'ترتيب ليلة اللعب' : language==='fr'?'CLASSEMENT DE LA SESSION':language==='es'?'CLASIFICACIÓN DE LA SESIÓN':'GAME NIGHT STANDINGS'}</span><h2>{language === 'ar' ? 'نتائج الجلسة' : language==='fr'?'Scores de la session':language==='es'?'Puntuaciones de la sesión':'Session scores'}</h2></div>
          <button className="text-button" onClick={onResetTournament}>{language === 'ar' ? 'تصفير' : 'Reset'}</button>
        </div>
        <div className="tournament-ranking">
          {tournament.map((player,index) => <motion.div layout={!reducedMotion} initial={reducedMotion?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:reducedMotion?0:.22,delay:reducedMotion?0:index*.025}} className="tournament-row" key={player.playerName}>
            <span className="tournament-rank">{String(index + 1).padStart(2,'0')}</span>
            <span className="tournament-player-copy"><strong>{player.playerName}</strong><small>{Object.entries(player.byGame).map(([gameId,points]) => `${games.find(game => game.id === gameId)?.name[language] ?? gameId} ${points}`).join(' · ') || (language === 'ar' ? 'لم يحرز نقاطاً بعد' : 'No points yet')}</small></span><motion.b key={player.total} initial={reducedMotion?false:{opacity:0,y:5,scale:.92}} animate={{opacity:1,y:0,scale:1}} transition={{duration:reducedMotion?0:.2}}>{player.total}</motion.b>
          </motion.div>)}
        </div>
        <p className="tournament-note">{language === 'ar' ? 'النقاط بتبقى خلال جلسة اللعب وبين الألعاب، وبتبدأ من الصفر بعد إغلاق التطبيق نهائياً.' : language==='fr'?'Les scores restent pendant la session et entre les jeux. Ils repartent à zéro après la fermeture complète de l’application.':language==='es'?'Las puntuaciones se mantienen durante la sesión y entre juegos. Se reinician al cerrar la aplicación por completo.':'Scores carry across games during this session and reset after the app is fully closed.'}</p>
        <details className="score-rules">
          <summary>{language==='ar'?'كيف تُحتسب النقاط؟':language==='fr'?'Comment les points sont-ils calculés ?':language==='es'?'¿Cómo se calculan los puntos?':'How are points scored?'}</summary>
          <ul>{scoreRules[language].map(rule=><li key={rule}>{rule}</li>)}</ul>
        </details>

      </section>}
      <div className="section-heading">
        <div><span className="eyebrow">{worldLabel}</span><h2>{copy.games}</h2><p>{copy.subtitle}</p></div>
        <span className="games-count"><strong>8</strong><small>/ 8</small></span>
      </div>
      <label className="search-field">
        <svg viewBox="0 0 24 24" className="ui-icon"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
        <input value={query} onChange={event=>onQuery(event.target.value)} placeholder={copy.search} aria-label={copy.search}/>
        {query&&<button onClick={()=>onQuery('')} aria-label="Clear search">×</button>}
      </label>

      <button type="button" className="quick-play-button" onClick={onSurpriseGame}>
        <span className="quick-play-mark" aria-hidden="true">✦</span>
        <span><strong>{surpriseLabel}</strong><small>{language==='ar'?'اختيار لعبة من ألعاب FABLE دون تكرار الاختيار السابق':language==='fr'?'Une des huit créations FABLE, sans répéter le dernier choix':language==='es'?'Uno de los ocho juegos FABLE, sin repetir el último':'Pick from the eight FABLE games without repeating the last surprise'}</small></span>
        <span className="quick-play-arrow" aria-hidden="true">↗</span>
      </button>

      <div className="game-grid">
        {filtered.map((game,index)=>(
          <motion.button
            type="button"
            key={game.id}
            className="game-card"
            style={{'--game-accent':game.accent} as MotionStyle}
            onClick={()=>onSelect(game)}
            initial={reducedMotion?false:{opacity:0,y:14}}
            animate={{opacity:1,y:0}}
            whileTap={reducedMotion?undefined:{scale:.985}}
            transition={{duration:reducedMotion?0:.28,delay:reducedMotion?0:index*.045,ease:[.22,.68,0,1]}}
          >
            <span className="game-card-top"><span>{originalGameLabel}</span><i>{String(index+1).padStart(2,'0')}</i></span>
            <GameArt gameId={game.id}/>
            <span className="game-card-copy">
              <strong>{game.name[language]}</strong>
              <small>{game.tagline[language]}</small>
            </span>
            <span className="game-card-arrow" aria-hidden="true">↗</span>
          </motion.button>
        ))}
      </div>
      {filtered.length===0&&<p className="empty-state">{copy.noMatches}</p>}
      <p className="home-note">{rtl?'مصمّمة لليلة لعب واحدة تجمع الجميع.':'Made for one shared game night.'}</p>

      <nav className="bottom-nav" aria-label="Main navigation">
        <button className="active" onClick={()=>onPage('home')}><span className="nav-symbol nav-home"/><small>{copy.home}</small></button>
        <button onClick={()=>onPage('settings')}><span className="nav-symbol nav-settings"/><small>{copy.settings}</small></button>
      </nav>
    </motion.section>
  );
}