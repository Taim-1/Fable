import { useMemo, useRef, useState } from 'react';
import type { GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import { assignMafiaRoles, determineMafiaWinner, resolveMafiaTargetVote, resolveNight, resolveTownVote, type MafiaAssignment } from '@/games/mafia/rules';
import { messages } from '@/i18n/messages';
import { GameArt } from '@/app/components/GameArt';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

type Phase =
 | 'intro'|'role-handoff'|'role-card'|'night-intro'|'mafia-handoff'|'mafia-action'
 | 'doctor-handoff'|'doctor-action'|'detective-handoff'|'detective-action'|'detective-result'
 | 'day-report'|'day-discussion'|'vote-handoff'|'vote'|'vote-result'|'result';

interface Props { readonly game:GameDefinition; readonly players:readonly Player[]; readonly language:Language; readonly onExit:()=>void; readonly onAward:(playerName:string,points:number,gameId:GameDefinition['id'])=>void; readonly tournament:readonly PlayerTournamentScore[]; readonly onRestartNight:()=>void }
const roleText:Record<Language,Record<string,string>>={
 ar:{mafia:'مافيا',citizen:'مواطن',doctor:'مسعف',detective:'محقق'},
 en:{mafia:'Mafia',citizen:'Citizen',doctor:'Doctor',detective:'Detective'},
 fr:{mafia:'Mafia',citizen:'Citoyen',doctor:'Médecin',detective:'Détective'},
 es:{mafia:'Mafia',citizen:'Ciudadano',doctor:'Médico',detective:'Detective'},
};
export function MafiaSession({game,players,language,onExit,onAward,tournament,onRestartNight}:Props):JSX.Element {
 const copy=messages[language];
 const [matchNumber,setMatchNumber]=useState(0);
 const roles=useMemo(()=>assignMafiaRoles(players),[players,matchNumber]);
 const [phase,setPhase]=useState<Phase>('intro');
 const [roleIndex,setRoleIndex]=useState(0);
 const [alive,setAlive]=useState<readonly string[]>(players.map(player=>player.id));
 const [mafiaTarget,setMafiaTarget]=useState('');
 const [mafiaVoterIndex,setMafiaVoterIndex]=useState(0);
 const [mafiaVotes,setMafiaVotes]=useState<readonly string[]>([]);
 const [doctorTarget,setDoctorTarget]=useState('');
 const [detectiveTarget,setDetectiveTarget]=useState('');
 const [dayResult,setDayResult]=useState('');
 const [winner,setWinner]=useState<'mafia'|'town'|null>(null);
 const [voterIndex,setVoterIndex]=useState(0);
 const [voteTarget,setVoteTarget]=useState('');
 const [votes,setVotes]=useState<readonly string[]>([]);
 const [round,setRound]=useState(1);
 const tournamentAwarded=useRef(false);
 const awardMafiaWinner=(side:'mafia'|'town',survivors:readonly string[])=>{
  if(tournamentAwarded.current)return;
  tournamentAwarded.current=true;
  players.filter(player=>survivors.includes(player.id)&&((side==='mafia'&&roleFor(player.id)==='mafia')||(side==='town'&&roleFor(player.id)!=='mafia'))).forEach(player=>onAward(player.name,3,'mafia'));
 };
 const roleFor=(id:string):MafiaAssignment['role']=>roles.find(item=>item.playerId===id)?.role??'citizen';
 const mafiaPlayers=roles.filter(item=>item.role==='mafia'&&alive.includes(item.playerId));
 const currentMafia=mafiaPlayers[mafiaVoterIndex];
 const doctor=roles.find(item=>item.role==='doctor'&&alive.includes(item.playerId));
 const detective=roles.find(item=>item.role==='detective'&&alive.includes(item.playerId));
 const currentRole=roleFor(players[roleIndex]?.id??'');
 const currentVoter=players.find(player=>player.id===alive[voterIndex]);
 const activePlayers=players.filter(player=>alive.includes(player.id));
 const finishResult=(nextAlive:readonly string[],message:string)=>{
  setAlive(nextAlive);setDayResult(message);
  const outcome=determineMafiaWinner(roles,nextAlive);
  if(outcome){setWinner(outcome);awardMafiaWinner(outcome,nextAlive);setPhase('result');}
  else setPhase('day-report');
 };
 const startNewMatch=()=>{
  tournamentAwarded.current=false;
  setMatchNumber(value=>value+1);
  setPhase('intro');
  setRoleIndex(0);
  setAlive(players.map(player=>player.id));
  setMafiaTarget('');
  setMafiaVoterIndex(0);
  setMafiaVotes([]);
  setDoctorTarget('');
  setDetectiveTarget('');
  setDayResult('');
  setWinner(null);
  setVoterIndex(0);
  setVoteTarget('');
  setVotes([]);
  setRound(1);
 };
 const startRoles=()=>{setRoleIndex(0);setPhase('role-handoff');};
 const revealRole=()=>setPhase('role-card');
 const nextRole=()=>{
  if(roleIndex<players.length-1){setRoleIndex(index=>index+1);setPhase('role-handoff');}
  else setPhase('night-intro');
 };
 const beginNight=()=>{
  setMafiaTarget('');
  setMafiaVoterIndex(0);
  setMafiaVotes([]);
  setDoctorTarget('');
  setDetectiveTarget('');
  if(!mafiaPlayers.length){finishResult(alive,copy.result);return;}
  setPhase('mafia-handoff');
 };
 const chooseMafiaTarget=()=>{
  if(!mafiaTarget)return;
  const nextVotes=[...mafiaVotes,mafiaTarget];
  setMafiaVotes(nextVotes);
  if(mafiaVoterIndex<mafiaPlayers.length-1){
   setMafiaVoterIndex(index=>index+1);
   setMafiaTarget('');
   setPhase('mafia-handoff');
   return;
  }
  const mafiaTally=resolveMafiaTargetVote(nextVotes,alive,mafiaPlayers.map(player=>player.playerId));
  const selectedTarget=mafiaTally.targetPlayerId;
  setMafiaTarget(selectedTarget??'');
  if(selectedTarget&&doctor)setPhase('doctor-handoff');
  else if(detective)setPhase('detective-handoff');
  else resolveNightNow(selectedTarget);
 };
 const chooseDoctorTarget=()=>{
  if(!doctorTarget)return;
  if(detective)setPhase('detective-handoff');
  else resolveNightNow();
 };
 const chooseDetectiveTarget=()=>{
  if(!detectiveTarget)return;
  setPhase('detective-result');
 };
 const closeInvestigation=()=>resolveNightNow();
 const resolveNightNow=(targetId:string|null=mafiaTarget||null)=>{
  const outcome=resolveNight(targetId,doctorTarget||null,alive);
  const next=outcome.eliminatedPlayerId?alive.filter(id=>id!==outcome.eliminatedPlayerId):alive;
  const message=outcome.eliminatedPlayerId
   ? `${players.find(player=>player.id===outcome.eliminatedPlayerId)?.name??''} · ${copy.eliminated} · ${roleText[language][roleFor(outcome.eliminatedPlayerId)]}`
   : targetId&&outcome.saved?copy.saved:copy.noConsensus;
  finishResult(next,message);
 };
 const startVote=()=>{setVotes([]);setVoterIndex(0);setVoteTarget('');setPhase('vote-handoff');};
 const castVote=()=>{
  if(!voteTarget)return;
  const next=[...votes,voteTarget];setVotes(next);setVoteTarget('');
  if(voterIndex<alive.length-1){setVoterIndex(index=>index+1);setPhase('vote-handoff');return;}
  const result=resolveTownVote(alive,next,alive);
  const removed=result.winner;
  const nextAlive=removed?alive.filter(id=>id!==removed):alive;
  const text=removed
   ? `${players.find(player=>player.id===removed)?.name??''} · ${copy.eliminated} · ${roleText[language][roleFor(removed)]}`
   : copy.tie;
  setDayResult(text);
  const outcome=determineMafiaWinner(roles,nextAlive);
  setAlive(nextAlive);
  if(outcome){setWinner(outcome);awardMafiaWinner(outcome,nextAlive);setPhase('result');}
  else setPhase('vote-result');
 };
 const nightTargetList=(excludeMafia:boolean)=>activePlayers.filter(player=>!excludeMafia||roleFor(player.id)!=='mafia');

 return (
  <section className="session-screen mafia-session">
   <header className="session-topbar">
    <button className="back-button" onClick={onExit}><span>‹</span>{copy.backGames}</button>
    <div className="session-brand"><img src="/brand/fable-mark.svg" alt=""/><span>FABLE</span></div>
    <span className="session-cycle">{String(round).padStart(2,'0')}</span>
   </header>
   <div className="session-title-row"><GameArt gameId={game.id}/><div><span className="eyebrow">FABLE STRATEGY</span><h1>{game.name[language]}</h1></div></div>

   {phase==='intro'&&<div className="session-card session-intro"><span className="session-emblem">✦</span><span className="eyebrow">{copy.players} · {players.length}</span><h2>{game.name[language]}</h2><p>{game.description[language]}</p><div className="session-note">{copy.private}</div><GameRulesPanel gameId="mafia" language={language}/><button className="primary-button" onClick={startRoles}>{copy.start} <span>↗</span></button></div>}

   {phase==='role-handoff'&&<div className="session-card handoff-card"><span className="step-label">{roleIndex+1}/{players.length}</span><p>{copy.pass}</p><strong className="handoff-player">{players[roleIndex]?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={revealRole}>{copy.reveal} <span>↗</span></button></div>}
   {phase==='role-card'&&<div className="session-card private-card"><span className="eyebrow">{copy.players} · {roleIndex+1}</span><h2>{players[roleIndex]?.name}</h2><div className={`role-badge role-${currentRole}`}>{roleText[language][currentRole]}</div>
    {currentRole==='mafia'&&<p>{(()=>{
     const teammates=roles.filter(item=>item.role==='mafia'&&item.playerId!==players[roleIndex]?.id)
      .map(item=>players.find(player=>player.id===item.playerId)?.name).filter(Boolean).join(language==='ar'?'، ':' · ');
     if(!teammates)return ({ar:'أنت عضو المافيا الوحيد.',en:'You are the only Mafia member.',fr:'Tu es le seul membre de la Mafia.',es:'Eres el único miembro de la Mafia.'})[language];
     return ({ar:'فريق المافيا: '+teammates,en:'Your Mafia team: '+teammates,fr:'Ton équipe Mafia : '+teammates,es:'Tu equipo de Mafia: '+teammates})[language];
    })()}</p>}
    <p>{copy.private}</p><button className="primary-button" onClick={nextRole}>{roleIndex===players.length-1?copy.continue:copy.next} <span>↗</span></button></div>}

   {phase==='night-intro'&&<div className="session-card"><span className="eyebrow">{copy.night} · {round}</span><h2>{copy.night}</h2><p>{({ar:'يصوّت أفراد المافيا سراً على هدف واحد، ثم يختار المسعف لاعباً لينقذه ويفحص المحقق لاعباً آخر. بعد ذلك يناقش أهل المدينة ويصوّتون.',en:'Mafia members secretly vote for one target. The Doctor may protect a player and the Detective checks another. The Town then discusses and votes.',fr:'Les membres de la Mafia votent secrètement pour une cible. Le Médecin peut protéger un joueur et le Détective en examine un autre. La Ville discute puis vote.',es:'Los miembros de la Mafia votan en secreto por un objetivo. El Médico puede proteger a un jugador y el Detective investiga a otro. Después, la Ciudad debate y vota.'})[language]}</p><button className="primary-button" onClick={beginNight}>{copy.continue} <span>↗</span></button></div>}

   {phase==='mafia-handoff'&&<div className="session-card handoff-card"><span className="eyebrow">{copy.night} · {copy.mafia} · {mafiaVoterIndex+1}/{mafiaPlayers.length}</span><p>{copy.pass}</p><strong className="handoff-player">{players.find(player=>player.id===currentMafia?.playerId)?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={()=>setPhase('mafia-action')}>{copy.continue}</button></div>}
   {phase==='mafia-action'&&<div className="session-card"><span className="eyebrow">{copy.mafia} · {mafiaVoterIndex+1}/{mafiaPlayers.length}</span><h2>{players.find(player=>player.id===currentMafia?.playerId)?.name}</h2><p>{copy.choose}</p><div className="choice-list">{nightTargetList(true).map(player=><button key={player.id} className={mafiaTarget===player.id?'choice selected':'choice'} onClick={()=>setMafiaTarget(player.id)}><span>{player.name}</span><i>{mafiaTarget===player.id?'✓':''}</i></button>)}</div><button className="primary-button" disabled={!mafiaTarget} onClick={chooseMafiaTarget}>{copy.submit}</button></div>}

   {phase==='doctor-handoff'&&<div className="session-card handoff-card"><span className="eyebrow">{copy.doctor}</span><p>{copy.pass}</p><strong className="handoff-player">{players.find(player=>player.id===doctor?.playerId)?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={()=>setPhase('doctor-action')}>{copy.continue}</button></div>}
   {phase==='doctor-action'&&<div className="session-card"><span className="eyebrow">{copy.doctor}</span><h2>{copy.choose}</h2><div className="choice-list">{activePlayers.map(player=><button key={player.id} className={doctorTarget===player.id?'choice selected':'choice'} onClick={()=>setDoctorTarget(player.id)}><span>{player.name}</span><i>{doctorTarget===player.id?'✓':''}</i></button>)}</div><button className="primary-button" disabled={!doctorTarget} onClick={chooseDoctorTarget}>{copy.continue}</button></div>}

   {phase==='detective-handoff'&&<div className="session-card handoff-card"><span className="eyebrow">{copy.detective}</span><p>{copy.pass}</p><strong className="handoff-player">{players.find(player=>player.id===detective?.playerId)?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={()=>setPhase('detective-action')}>{copy.continue}</button></div>}
   {phase==='detective-action'&&<div className="session-card"><span className="eyebrow">{copy.detective}</span><h2>{copy.choose}</h2><div className="choice-list">{activePlayers.filter(player=>player.id!==detective?.playerId).map(player=><button key={player.id} className={detectiveTarget===player.id?'choice selected':'choice'} onClick={()=>setDetectiveTarget(player.id)}><span>{player.name}</span><i>{detectiveTarget===player.id?'✓':''}</i></button>)}</div><button className="primary-button" disabled={!detectiveTarget} onClick={chooseDetectiveTarget}>{copy.investigated}</button></div>}
   {phase==='detective-result'&&detectiveTarget&&<div className="session-card"><span className="eyebrow">{copy.detective}</span><h2>{players.find(player=>player.id===detectiveTarget)?.name}</h2><div className="private-content">{roleText[language][roleFor(detectiveTarget)]}</div><p>{copy.private}</p><button className="primary-button" onClick={closeInvestigation}>{copy.continue}</button></div>}

   {phase==='day-report'&&<div className="session-card"><span className="eyebrow">{copy.day} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p><div className="alive-strip">{activePlayers.map(player=><span key={player.id}>{player.name}</span>)}</div><button className="primary-button" onClick={()=>setPhase('day-discussion')}>{copy.continue}</button></div>}
   {phase==='day-discussion'&&<div className="session-card"><span className="eyebrow">{copy.day} · {round}</span><h2>{copy.vote}</h2><p>{({ar:'ناقشوا ما حدث، ثم مرّروا الهاتف للتصويت.',en:'Discuss what happened, then pass the phone to vote.',fr:'Discutez de la nuit, puis faites passer le téléphone pour voter.',es:'Comentad lo ocurrido y pasad el teléfono para votar.'})[language]}</p><button className="primary-button" onClick={startVote}>{copy.vote} <span>↗</span></button></div>}

   {phase==='vote-handoff'&&<div className="session-card handoff-card"><span className="eyebrow">{copy.vote} · {voterIndex+1}/{alive.length}</span><p>{copy.pass}</p><strong className="handoff-player">{currentVoter?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={()=>setPhase('vote')}>{copy.continue}</button></div>}
   {phase==='vote'&&<div className="session-card"><span className="eyebrow">{copy.vote} · {voterIndex+1}/{alive.length}</span><h2>{currentVoter?.name}</h2><div className="choice-list">{activePlayers.filter(player=>player.id!==currentVoter?.id).map(player=><button key={player.id} className={voteTarget===player.id?'choice selected':'choice'} onClick={()=>setVoteTarget(player.id)}><span>{player.name}</span><i>{voteTarget===player.id?'✓':''}</i></button>)}</div><button className="primary-button" disabled={!voteTarget} onClick={castVote}>{copy.submit}</button></div>}

   {phase==='vote-result'&&<div className="session-card"><span className="eyebrow">{copy.vote} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p><div className="alive-strip">{activePlayers.map(player=><span key={player.id}>{player.name}</span>)}</div><button className="primary-button" onClick={()=>{setRound(value=>value+1);setPhase('night-intro');}}>{copy.night} <span>↗</span></button></div>}
   {phase==='result'&&<div className="session-card result-card"><span className="result-spark">✦</span><span className="eyebrow">{copy.result}</span><h2>{winner==='mafia'?copy.mafia:copy.citizen}</h2><p>{winner==='mafia'?(language==='ar'?'سيطرت المافيا على المدينة.':'The Mafia has taken control.'): (language==='ar'?'كشف المواطنون جميع أفراد المافيا.':'The town uncovered every Mafia member.')}</p><div className="result-list">{players.map(player=><div key={player.id}><span>{player.name}</span><strong>{roleText[language][roleFor(player.id)]}</strong></div>)}</div>{tournament.length>0&&<div className="result-list tournament-result-list">{tournament.slice(0,5).map((entry,index)=><div key={entry.playerName}><span>{index+1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}<RoundCompletionActions language={language} onRepeatGame={startNewMatch} onChangeGame={onExit} onRestartNight={onRestartNight}/></div>}
   <footer className="session-footer"><span>{copy.players}: {activePlayers.length}/{players.length}</span><span>{copy.round} {round}</span></footer>
  </section>
 );
}