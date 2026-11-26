import type { GameDefinition, Language, Player } from '@/domain/types';
import { playerScoreKey } from '@/core/tournament';
import type { MessageKey } from '@/i18n/messages';
import { GameArt } from '@/app/components/GameArt';

interface Props {
  readonly game:GameDefinition;
  readonly players:readonly Player[];
  readonly language:Language;
  readonly copy:Record<MessageKey,string>;
  readonly onName:(id:string,name:string)=>void;
  readonly onAdd:()=>void;
  readonly onRemove:(id:string)=>void;
  readonly onBack:()=>void;
  readonly onStart:()=>void;
  readonly invalid:boolean;
}
export function SetupScreen({game,players,language,copy,onName,onAdd,onRemove,onBack,onStart,invalid}:Props):JSX.Element {
  const ready=players.length>=game.minPlayers&&players.every(player=>player.name.trim())&&new Set(players.map(player=>playerScoreKey(player.name))).size===players.length;
  return (
    <section className="setup-screen">
      <button className="back-button" onClick={onBack}><span>‹</span>{copy.back}</button>
      <div className="setup-game-hero" style={{'--game-accent':game.accent} as React.CSSProperties}>
        <GameArt gameId={game.id}/>
        <span className="eyebrow">FABLE ORIGINAL GAME</span>
        <h1>{game.name[language]}</h1>
        <p>{game.description[language]}</p>
      </div>
      <div className="setup-heading"><div><span className="eyebrow">{copy.ready}</span><h2>{copy.players}</h2></div><span>{players.length} / {game.maxPlayers}</span></div>
      <div className="player-editor">
        {players.map((player,index)=>(
          <div className="player-input-row" key={player.id}>
            <span className="player-index">{String(index+1).padStart(2,'0')}</span>
            <input value={player.name} onChange={event=>onName(player.id,event.target.value)} maxLength={24} placeholder={copy.name+' '+(index+1)} aria-label={copy.name+' '+(index+1)}/>
            <button onClick={()=>onRemove(player.id)} disabled={players.length<=game.minPlayers} aria-label={copy.remove}>−</button>
          </div>
        ))}
        <button className="add-player-button" onClick={onAdd} disabled={players.length>=game.maxPlayers}><span>＋</span>{copy.add}</button>
      </div>
      <div className="setup-hint"><span>{copy.min}: {game.minPlayers}</span><span>{copy.max}: {game.maxPlayers}</span></div>
      {invalid&&<p className="validation-message">{copy.enterNames} {copy.duplicateName}</p>}
      <button className="primary-button setup-launch" disabled={!ready} onClick={onStart}>{copy.start}<span>↗</span></button>
      <p className="offline-note">{copy.offline} · {copy.noRepeat}</p>
    </section>
  );
}