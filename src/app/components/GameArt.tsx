import type { JSX } from 'react';
import type { GameId } from '@/domain/types';

interface Props { readonly gameId:GameId; readonly className?:string }
export function GameArt({gameId,className=''}:Props):JSX.Element {
  return <span className={['game-art',`game-art--${gameId}`,className].filter(Boolean).join(' ')} aria-hidden="true">
    <img src={`/games/${gameId}.svg`} alt="" width={640} height={420} loading="lazy" decoding="async" draggable="false"/>
    <span className="game-art-orbit"/>
  </span>;
}