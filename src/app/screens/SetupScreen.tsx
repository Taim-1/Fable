import { useState } from 'react';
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
  readonly onMove:(id:string,direction:'up'|'down')=>void;
  readonly onBack:()=>void;
  readonly onStart:(landscapeForDraw:boolean)=>void;
  readonly invalid:boolean;
}
const drawOrientationCopy: Record<Language, {title:string;description:string;portrait:string;landscape:string}> = {
  ar: { title:'اتجاه لوحة الرسم', description:'اختاروا طريقة عرض لعبة الرسم فقط. باقي التطبيق يبقى على الإعداد العام.', portrait:'عمودي', landscape:'أفقي' },
  en: { title:'Drawing layout', description:'Choose the layout for this drawing game only. The rest of the app keeps its normal setting.', portrait:'Portrait', landscape:'Landscape' },
  fr: { title:'Format du dessin', description:'Choisissez le format de cette partie uniquement. Le reste de l’application garde son réglage.', portrait:'Portrait', landscape:'Paysage' },
  es: { title:'Diseño del dibujo', description:'Elige el formato solo para esta partida. El resto de la aplicación conserva su ajuste.', portrait:'Vertical', landscape:'Horizontal' },
};

export function SetupScreen({game,players,language,copy,onName,onAdd,onRemove,onMove,onBack,onStart,invalid}:Props):JSX.Element {
  const [landscapeForDraw,setLandscapeForDraw]=useState(false);
  const ready=players.length>=game.minPlayers&&players.every(player=>player.name.trim())&&new Set(players.map(player=>playerScoreKey(player.name))).size===players.length;
  return (
    <section className="setup-screen">
      <button className="back-button" onClick={onBack}><span>‹</span>{copy.back}</button>
      <div className="setup-game-hero" style={{'--game-accent':game.accent} as React.CSSProperties}>
        <GameArt gameId={game.id}/>
        <span className="eyebrow">{language==='ar'?'لعبة من FABLE':language==='fr'?'JEU FABLE':language==='es'?'JUEGO FABLE':'FABLE ORIGINAL GAME'}</span>
        <h1>{game.name[language]}</h1>
        <p>{game.description[language]}</p>
      </div>

      {game.id==='draw'&&<section className="draw-orientation-panel" aria-label={drawOrientationCopy[language].title}>
        <div className="draw-orientation-heading">
          <span className="draw-orientation-symbol" aria-hidden="true">▱</span>
          <div><strong>{drawOrientationCopy[language].title}</strong><p>{drawOrientationCopy[language].description}</p></div>
        </div>
        <div className="draw-orientation-options" role="group" aria-label={drawOrientationCopy[language].title}>
          <button type="button" className={!landscapeForDraw?'draw-orientation-option selected':'draw-orientation-option'} aria-pressed={!landscapeForDraw} onClick={()=>setLandscapeForDraw(false)}>
            <span className="orientation-mini-icon portrait" aria-hidden="true"><i/></span><strong>{drawOrientationCopy[language].portrait}</strong>
          </button>
          <button type="button" className={landscapeForDraw?'draw-orientation-option selected':'draw-orientation-option'} aria-pressed={landscapeForDraw} onClick={()=>setLandscapeForDraw(true)}>
            <span className="orientation-mini-icon landscape" aria-hidden="true"><i/></span><strong>{drawOrientationCopy[language].landscape}</strong>
          </button>
        </div>
      </section>}
      <div className="setup-heading"><div><span className="eyebrow">{copy.ready}</span><h2>{copy.players}</h2></div><span>{players.length} / {game.maxPlayers}</span></div>
      <div className="player-editor">
        {players.map((player,index)=>(
          <div className="player-input-row" key={player.id}>
            <span className="player-index">{String(index+1).padStart(2,'0')}</span>
            <input value={player.name} onChange={event=>onName(player.id,event.target.value)} maxLength={24} placeholder={copy.name+' '+(index+1)} aria-label={copy.name+' '+(index+1)}/>
            <div className="player-row-actions">
              <button type="button" className="player-order-button" onClick={()=>onMove(player.id,'up')} disabled={index===0} aria-label={copy.moveUp} title={copy.moveUp}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>
              </button>
              <button type="button" className="player-order-button" onClick={()=>onMove(player.id,'down')} disabled={index===players.length-1} aria-label={copy.moveDown} title={copy.moveDown}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6 6 6-6"/></svg>
              </button>
              <button type="button" className="player-remove-button" onClick={()=>onRemove(player.id)} disabled={players.length<=game.minPlayers} aria-label={copy.remove} title={copy.remove}>−</button>
            </div>
          </div>
        ))}
        <button className="add-player-button" onClick={onAdd} disabled={players.length>=game.maxPlayers}><span>＋</span>{copy.add}</button>
      </div>
      <div className="setup-hint"><span>{copy.min}: {game.minPlayers}</span><span>{copy.max}: {game.maxPlayers}</span></div>
      {invalid&&<p className="validation-message">{copy.enterNames} {copy.duplicateName}</p>}
      <button className="primary-button setup-launch" disabled={!ready} onClick={()=>onStart(game.id==='draw'&&landscapeForDraw)}>{copy.start}<span>↗</span></button>
      <p className="offline-note">{copy.offline} · {copy.noRepeat}</p>
    </section>
  );
}