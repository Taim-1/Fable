import { motion } from 'framer-motion';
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
  readonly onPage:(page:'home'|'themes'|'settings')=>void;
  readonly tournament:readonly PlayerTournamentScore[];
  readonly onResetTournament:()=>void;
}

export function HomeScreen({games,language,copy,theme,query,onQuery,onSelect,onPage,tournament,onResetTournament}:Props):JSX.Element {
  const rtl=language==='ar';
  const filtered=games.filter(game=>
    [game.name[language],game.tagline[language],game.description[language]]
      .join(' ').toLocaleLowerCase(language).includes(query.toLocaleLowerCase(language)),
  );
  return (
    <motion.section className="home-screen" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.38}}>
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
        <div className="hero-brand">
          <Brand compact/>
          <h1>FABLE</h1>
        </div>
        <p className="hero-tagline">{copy.tagline}</p>
        <div className="hero-feature-row">
          <span><i className="feature-mark feature-mark--offline"/>{copy.offline}</span>
          <b/>
          <span><i className="feature-mark feature-mark--games"/>8 {language==='ar'?'ألعاب':language==='fr'?'JEUX':language==='es'?'JUEGOS':'GAMES'}</span>
        </div>
        <span className="hero-caption">THE FABLE COLLECTION</span>
      </section>

      {tournament.length > 0 && <section className="tournament-panel">
        <div className="section-heading tournament-heading">
          <div><span className="eyebrow">{language === 'ar' ? 'ترتيب ليلة اللعب' : 'GAME NIGHT STANDINGS'}</span><h2>{language === 'ar' ? 'النتائج المجمّعة' : 'Cumulative scores'}</h2></div>
          <button className="text-button" onClick={onResetTournament}>{language === 'ar' ? 'تصفير' : 'Reset'}</button>
        </div>
        <div className="tournament-ranking">
          {tournament.map((player,index) => <div className="tournament-row" key={player.playerName}>
            <span className="tournament-rank">{String(index + 1).padStart(2,'0')}</span>
            <span className="tournament-player-copy"><strong>{player.playerName}</strong><small>{Object.entries(player.byGame).map(([gameId,points]) => `${games.find(game => game.id === gameId)?.name[language] ?? gameId} ${points}`).join(' · ') || (language === 'ar' ? 'لم يحرز نقاطاً بعد' : 'No points yet')}</small></span><b>{player.total}</b>
          </div>)}
        </div>
        <p className="tournament-note">{language === 'ar' ? 'النقاط محفوظة وبتكمل معكم حتى لو غيّرتوا اللعبة.' : 'Scores are saved and carry over when you switch games.'}</p>
      </section>}
      <div className="section-heading">
        <div><span className="eyebrow">A WORLD OF STORIES</span><h2>{copy.games}</h2><p>{copy.subtitle}</p></div>
        <span className="games-count"><strong>8</strong><small>/ 8</small></span>
      </div>
      <label className="search-field">
        <svg viewBox="0 0 24 24" className="ui-icon"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
        <input value={query} onChange={event=>onQuery(event.target.value)} placeholder={copy.search} aria-label={copy.search}/>
        {query&&<button onClick={()=>onQuery('')} aria-label="Clear search">×</button>}
      </label>

      <div className="game-grid">
        {filtered.map((game,index)=>(
          <button
            type="button"
            key={game.id}
            className="game-card"
            style={{'--game-accent':game.accent} as React.CSSProperties}
            onClick={()=>onSelect(game)}
          >
            <span className="game-card-top"><span>FABLE ORIGINAL</span><i>{String(index+1).padStart(2,'0')}</i></span>
            <GameArt gameId={game.id}/>
            <span className="game-card-copy">
              <strong>{game.name[language]}</strong>
              <small>{game.tagline[language]}</small>
            </span>
            <span className="game-card-arrow" aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
      {filtered.length===0&&<p className="empty-state">{copy.noMatches}</p>}
      <p className="home-note">{rtl?'مصمّمة لليلة لعب واحدة تجمع الجميع.':'Made for one shared game night.'}</p>

      <nav className="bottom-nav" aria-label="Main navigation">
        <button className="active" onClick={()=>onPage('home')}><span className="nav-symbol nav-home"/><small>{copy.home}</small></button>
        <button onClick={()=>onPage('themes')}><span className="nav-symbol nav-theme"/><small>{copy.themes}</small></button>
        <button onClick={()=>onPage('settings')}><span className="nav-symbol nav-settings"/><small>{copy.settings}</small></button>
      </nav>
    </motion.section>
  );
}