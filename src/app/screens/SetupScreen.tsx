import { useState } from 'react';
import type { GameDefinition, Language, Player } from '@/domain/types';
import { Icon } from '@/app/components/Icon';
import { isValidGameRoster } from '@/core/player-roster';
import type { MessageKey } from '@/i18n/messages';
import { FableTopBar } from '@/app/components/FableTopBar';
import { GameHero } from '@/app/components/GameHero';
import { screenCopy } from '@/i18n/screen-copy';
import { formatNumber } from '@/i18n/format';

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
export function SetupScreen({game,players,language,copy,onName,onAdd,onRemove,onMove,onBack,onStart,invalid}:Props):JSX.Element {
  const locale = screenCopy[language];
  const [landscapeForDraw,setLandscapeForDraw]=useState(false);
  const ready=isValidGameRoster(game,players);
  return (
    <section className="setup-screen" data-game-id={game.id} data-min-players={game.minPlayers} data-max-players={game.maxPlayers}>
      <FableTopBar backLabel={copy.back} onBack={onBack} />
      <GameHero
        gameId={game.id}
        accent={game.accent}
        eyebrow={locale.setupEyebrow}
        title={game.name[language]}
        description={game.description[language]}
        variant="setup"
      />

      {game.id==='draw'&&<section className="draw-orientation-panel" aria-label={locale.drawOrientation.title}>
        <div className="draw-orientation-heading">
          <span className="draw-orientation-symbol" aria-hidden="true">▱</span>
          <div><strong>{locale.drawOrientation.title}</strong><p>{locale.drawOrientation.description}</p></div>
        </div>
        <div className="draw-orientation-options" role="group" aria-label={locale.drawOrientation.title}>
          <button type="button" className={!landscapeForDraw?'draw-orientation-option selected':'draw-orientation-option'} aria-pressed={!landscapeForDraw} onClick={()=>setLandscapeForDraw(false)}>
            <span className="orientation-mini-icon portrait" aria-hidden="true"><i/></span><strong>{locale.drawOrientation.portrait}</strong>
          </button>
          <button type="button" className={landscapeForDraw?'draw-orientation-option selected':'draw-orientation-option'} aria-pressed={landscapeForDraw} onClick={()=>setLandscapeForDraw(true)}>
            <span className="orientation-mini-icon landscape" aria-hidden="true"><i/></span><strong>{locale.drawOrientation.landscape}</strong>
          </button>
        </div>
      </section>}
      <div className="setup-heading"><div><span className="eyebrow">{copy.ready}</span><h2>{copy.players}</h2></div><span className="setup-player-count" dir="ltr" aria-live="polite" aria-label={copy.players + ': ' + formatNumber(language,players.length) + ' / ' + formatNumber(language,game.maxPlayers)}>{formatNumber(language,players.length)} / {formatNumber(language,game.maxPlayers)}</span></div>
      <div className="player-editor">
        {players.map((player,index)=>(
          <div className="player-input-row" key={player.id}>
            <span className="player-index">{formatNumber(language,index+1,2)}</span>
            <input value={player.name} onChange={event=>onName(player.id,event.target.value)} maxLength={24} placeholder={copy.name+' '+(index+1)} aria-label={copy.name+' '+(index+1)}/>
            <div className="player-row-actions">
              <button type="button" className="player-order-button" onClick={()=>onMove(player.id,'up')} disabled={index===0} aria-label={copy.moveUp} title={copy.moveUp}>
                <Icon name="chevron-up"/>
              </button>
              <button type="button" className="player-order-button" onClick={()=>onMove(player.id,'down')} disabled={index===players.length-1} aria-label={copy.moveDown} title={copy.moveDown}>
                <Icon name="chevron-down"/>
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