import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ContentCard, GameDefinition, Language, Player } from '@/domain/types';
import { UniquePool } from '@/core/unique-pool';
import { getContentBank } from '@/data/content';
import { messages, type MessageKey } from '@/i18n/messages';
import { createMemoryChoices, checkSequenceStep } from '@/games/memory/rules';
import { validateLetterAnswer, type LetterAnswer } from '@/games/letter/rules';
import { evaluateCase } from '@/games/case/rules';
import { chooseMissionHolder, evaluateMissionGuess } from '@/games/mission/rules';
import { selectOutsider, resolveOutsiderVote } from '@/games/outside/rules';
import { selectIdentityPlayer, evaluateIdentityGuess } from '@/games/who/rules';
import { scoreCharade } from '@/games/charades/rules';
import { scoreDrawing } from '@/games/draw/rules';
import { GameArt } from '@/app/components/GameArt';
import { MafiaSession } from '@/app/session/MafiaSession';

type Phase =
 | 'loading'|'intro'|'handoff'|'reveal'|'discussion'|'vote-handoff'|'vote'|'guess'
 | 'timed'|'turn-result'|'drawing'|'draw-review'|'clues'|'suspects'
 | 'sequence-show'|'sequence-play'|'letter-play'|'letter-review'|'result';

interface Props {
 readonly game:GameDefinition;
 readonly players:readonly Player[];
 readonly language:Language;
 readonly onExit:()=>void;
}
interface ReviewAnswer extends LetterAnswer { readonly playerName:string }

const text=(language:Language,key:MessageKey):string=>messages[language][key];
const decoys:Record<Language,readonly string[]>={
 ar:['قمر','وردة','مفتاح','تاج','صدفة','جرس','فانوس','ريشة','بوصلة','نجمة'],
 en:['Moon','Rose','Key','Crown','Shell','Bell','Lantern','Feather','Compass','Star'],
 fr:['Lune','Rose','Clé','Couronne','Coquillage','Cloche','Lanterne','Plume','Boussole','Étoile'],
 es:['Luna','Rosa','Llave','Corona','Concha','Campana','Linterna','Pluma','Brújula','Estrella'],
};

function DrawingBoard({onClear}:{readonly onClear:()=>void}):JSX.Element {
 const ref=useRef<HTMLCanvasElement|null>(null);
 const drawing=useRef(false);
 const previous=useRef<{x:number;y:number}|null>(null);
 const getPoint=(event:PointerEvent<HTMLCanvasElement>)=>{
  const rect=event.currentTarget.getBoundingClientRect();
  return {x:(event.clientX-rect.left)*event.currentTarget.width/rect.width,y:(event.clientY-rect.top)*event.currentTarget.height/rect.height};
 };
 const begin=(event:PointerEvent<HTMLCanvasElement>)=>{
  event.currentTarget.setPointerCapture(event.pointerId);
  drawing.current=true;previous.current=getPoint(event);
 };
 const move=(event:PointerEvent<HTMLCanvasElement>)=>{
  if(!drawing.current)return;
  const ctx=event.currentTarget.getContext('2d');const point=getPoint(event);const from=previous.current;
  if(ctx&&from){ctx.strokeStyle='#F2DCC1';ctx.lineWidth=7;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(point.x,point.y);ctx.stroke();}
  previous.current=point;
 };
 const stop=()=>{drawing.current=false;previous.current=null;};
 const clear=()=>{const canvas=ref.current;const ctx=canvas?.getContext('2d');if(canvas&&ctx)ctx.clearRect(0,0,canvas.width,canvas.height);onClear();};
 return <div className="drawing-area"><canvas ref={ref} width={840} height={500} onPointerDown={begin} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} className="drawing-board" aria-label="Drawing canvas"/><button type="button" className="text-button" onClick={clear}>{text('ar','clear')}</button></div>;
}

export function GameSession(props:Props):JSX.Element {
 if(props.game.id==='mafia')return <MafiaSession game={props.game} players={props.players} language={props.language} onExit={props.onExit}/>;
 return <StandardGameSession {...props}/>;
}

function StandardGameSession({game,players,language,onExit}:Props):JSX.Element {
 const copy=messages[language];
 const bank=useMemo(()=>getContentBank(game.id,language),[game.id,language]);
 const pool=useMemo(()=>new UniquePool<ContentCard>(game.id),[game.id]);
 const [challenge,setChallenge]=useState<ContentCard|null>(null);
 const [phase,setPhase]=useState<Phase>('loading');
 const [cycle,setCycle]=useState(pool.cycle);
 const [remaining,setRemaining]=useState(pool.remaining(bank));
 const [playerIndex,setPlayerIndex]=useState(0);
 const [outsiderIndex]=useState(()=>selectOutsider(players.length));
 const [identityIndex]=useState(()=>selectIdentityPlayer(players.length));
 const [missionHolder]=useState(()=>chooseMissionHolder(players.length>=4?players.length:4)%players.length);
 const [votes,setVotes]=useState<readonly number[]>([]);
 const [voteIndex,setVoteIndex]=useState(0);
 const [voteChoice,setVoteChoice]=useState<number|null>(null);
 const [guess,setGuess]=useState('');
 const [answer,setAnswer]=useState('');
 const [answers,setAnswers]=useState<readonly ReviewAnswer[]>([]);
 const [privatePassCount,setPrivatePassCount]=useState(0);
 const [score,setScore]=useState(0);
 const [scores,setScores]=useState<readonly number[]>([0,0]);
 const [timer,setTimer]=useState(game.id==='word'?45:60);
 const [timerActive,setTimerActive]=useState(false);
 const [clueIndex,setClueIndex]=useState(0);
 const [memoryIndex,setMemoryIndex]=useState(0);
 const [memoryChoices,setMemoryChoices]=useState<readonly string[]>([]);
 const [error,setError]=useState('');
 const [result,setResult]=useState('');
 
 const currentPlayer=players[playerIndex]??players[0]!;
 const voter=players[voteIndex]??players[0]!;
 const sequence=challenge?.sequence?.[language]??[];
 const clues=challenge?.clues??[];
 const suspects=challenge?.suspects??[];

 const drawNext=useCallback(async()=>{
  setPhase('loading');setError('');
  try{
   const drawn=await pool.draw(bank);
   setChallenge(drawn.item.value);setCycle(drawn.cycle);setRemaining(drawn.remaining);
   setPlayerIndex(0);setVotes([]);setVoteIndex(0);setVoteChoice(null);setGuess('');setAnswer('');
   setAnswers([]);setScore(0);setClueIndex(0);setMemoryIndex(0);setTimer(game.id==='word'?45:60);
   setTimerActive(false);setResult('');setError('');
   setPhase('intro');
  }catch{setError(copy.noRepeat);setPhase('result');}
 },[pool,bank,game.id,copy.noRepeat]);

 useEffect(()=>{void drawNext();},[drawNext]);
 useEffect(()=>{
  if(!timerActive||timer<=0)return;
  const id=window.setTimeout(()=>setTimer(value=>Math.max(0,value-1)),1000);
  return ()=>window.clearTimeout(id);
 },[timer,timerActive]);
 useEffect(()=>{
  if(timerActive&&timer===0){setTimerActive(false);setPhase(game.id==='draw'?'draw-review':'turn-result');}
 },[timer,timerActive,game.id]);

 const timedLength=game.id==='word'?45:60;
 const startRound=()=>{
  setPlayerIndex(game.id==='mission'?missionHolder:game.id==='who'?(identityIndex+1)%players.length:0);
  setPrivatePassCount(0);
  if(game.id==='case'){setPhase('clues');return;}
  if(game.id==='memory'){
   const available=decoys[language].filter(item=>!sequence.includes(item));
   setMemoryChoices(createMemoryChoices(sequence,available));setPhase('sequence-show');return;
  }
  if(game.id==='letter'){setPhase('letter-play');return;}
  if(game.id==='mission'){setPhase('handoff');return;}
  setPhase('handoff');
 };

 const continueHandoff=()=>{
  setPhase('reveal');
 };
 const revealNext=()=>{
  if(game.id==='mission'){setPhase('discussion');return;}
  if(game.id==='word'||game.id==='charades'){setTimer(timedLength);setTimerActive(true);setPhase('timed');return;}
  if(game.id==='draw'){setTimer(timedLength);setTimerActive(true);setPhase('drawing');return;}
  if(game.id==='who'){
   if(privatePassCount>=players.length-2){setPhase('discussion');return;}
   setPrivatePassCount(count=>count+1);
   setPlayerIndex(index=>(index+1)%players.length);
   setPhase('handoff');return;
  }
  if(playerIndex<players.length-1){setPlayerIndex(index=>index+1);setPhase('handoff');return;}
  setPhase('discussion');
 };

 const beginHandoff=()=>{
  if(game.id==='mission')setPlayerIndex(missionHolder);
  setPhase('handoff');
 };

 const startDiscussionVote=()=>{
  setVotes([]);setVoteIndex(0);setVoteChoice(null);setPhase('vote-handoff');
 };

 const castVote=()=>{
  if(voteChoice===null)return;
  const next=[...votes,voteChoice];setVotes(next);setVoteChoice(null);
  if(voteIndex<players.length-1){setVoteIndex(index=>index+1);setPhase('vote-handoff');return;}
  if(game.id==='outside'){
   const outcome=resolveOutsiderVote(next,outsiderIndex);
   if(outcome.caught){setResult(copy.caught);setPhase('guess');}
   else{setResult(outcome.tie?copy.tie:copy.escaped);setPhase('result');}
  }else if(game.id==='mission'){
   setResult(evaluateMissionGuess(next,missionHolder)?copy.caught:copy.escaped);setPhase('result');
  }else{
   setResult(copy.result);setPhase('result');
  }
 };

 const submitGuess=()=>{
  const correct=game.id==='outside'
   ? guess.trim().normalize('NFKC').toLocaleLowerCase(language)===challenge?.title[language].normalize('NFKC').toLocaleLowerCase(language)
   : evaluateIdentityGuess(guess,challenge?.title[language]??'',language);
  setResult(correct?copy.correct:copy.wrong);setScore(correct?1:0);setPhase('result');
 };

 const submitTimedResult=(correct:boolean)=>{
  setTimerActive(false);
  if(correct)setScore(value=>value+1);
  if(game.id==='word')setScores(value=>{
   const next:[number,number]=[value[0]??0,value[1]??0];
   next[playerIndex%2]=(next[playerIndex%2]??0)+(correct?1:0);
   return next;
  });
  setResult(correct?copy.correct:copy.result);setPhase('turn-result');
 };

 const nextTimedPlayer=async()=>{
  if(playerIndex<players.length-1){
   setPlayerIndex(value=>value+1);setTimer(timedLength);setTimerActive(false);setPhase('handoff');return;
  }
  await drawNext();
 };

 const submitLetter=()=>{
  const letter=challenge?.letter?.[language]??'';
  const validation=validateLetterAnswer(answer,letter,answers,language);
  if(validation!=='valid'){
   setError(validation==='duplicate'?copy.duplicateName:validation==='wrong-letter'?copy.letter+' · '+letter:copy.enterNames);
   return;
  }
  const next=[...answers,{playerId:currentPlayer.id,playerName:currentPlayer.name,text:answer.trim(),accepted:true}];
  setAnswers(next);setAnswer('');setError('');
  if(playerIndex<players.length-1){setPlayerIndex(value=>value+1);setPhase('letter-play');}
  else setPhase('letter-review');
 };
 const toggleAnswer=(index:number)=>{
  setAnswers(rows=>rows.map((item,i)=>i===index?{...item,accepted:!item.accepted}:item));
 };
 const finishLetter=()=>{
  const accepted=answers.filter(item=>item.accepted).length;
  setScore(accepted);setResult(copy.result);setPhase('result');
 };

 const chooseMemory=(item:string)=>{
  const outcome=checkSequenceStep(sequence,memoryIndex,item);
  if(outcome==='wrong'){setResult(copy.wrong);setPhase('result');return;}
  if(outcome==='complete'){setScore(sequence.length);setResult(copy.correct);setPhase('result');return;}
  setMemoryIndex(index=>index+1);
 };

 const currentSuspect=(id:string)=>{
  const success=evaluateCase(challenge??({} as ContentCard),id);
  setScore(success?1:0);setResult(success?copy.correct:copy.wrong);setPhase('result');
 };

 const completeDrawing=(guessed:boolean)=>{
  const outcome=scoreDrawing(guessed);
  setScore(value=>value+outcome.points);setResult(guessed?copy.correct:copy.wrong);
  if(playerIndex<players.length-1){setPlayerIndex(index=>index+1);setPhase('handoff');}
  else setPhase('result');
 };

 const art=<GameArt gameId={game.id}/>;
 const title=challenge?.title[language]??game.name[language];
 const outsiderText=language==='ar'?'أنت برا السالفة':language==='fr'?'Tu es l’intrus':language==='es'?'Eres el infiltrado':'You are the outsider';
 
 return (
  <section className="session-screen">
   <header className="session-topbar">
    <button className="back-button" onClick={onExit}><span>‹</span>{copy.backGames}</button>
    <div className="session-brand"><img src="/brand/fable-mark.svg" alt=""/><span>FABLE</span></div>
    <span className="session-cycle">{String(cycle).padStart(2,'0')}</span>
   </header>

   <div className="session-title-row">
    {art}<div><span className="eyebrow">FABLE ORIGINAL</span><h1>{game.name[language]}</h1></div>
   </div>

   {phase==='loading'&&<div className="session-card"><span className="loader-orbit"/><p>{copy.loading}</p></div>}

   {phase==='intro'&&<div className="session-card session-intro">
    <span className="session-emblem">✦</span><span className="eyebrow">{copy.round} · {cycle}</span>
    <h2>{game.name[language]}</h2><p>{game.description[language]}</p>
    <div className="session-note">{copy.noRepeat}</div>
    <button className="primary-button" onClick={startRound}>{copy.start} <span>↗</span></button>
   </div>}

   {phase==='handoff'&&<div className="session-card handoff-card">
    <span className="step-label">{game.name[language]} · {playerIndex+1}/{players.length}</span>
    <p>{copy.pass}</p><strong className="handoff-player">{currentPlayer.name}</strong>
    <small>{copy.private}</small>
    <button className="primary-button" onClick={continueHandoff}>{copy.reveal} <span>↗</span></button>
   </div>}

   {phase==='reveal'&&<div className="session-card private-card">
    <span className="eyebrow">{game.id==='mission'?copy.mission:game.id==='outside'?copy.topic:game.id==='who'?copy.guess:game.name[language]}</span>
    <h2>{currentPlayer.name}</h2>
    <div className="private-content">
     {game.id==='outside'?(playerIndex===outsiderIndex?outsiderText:title):
      game.id==='who'?(playerIndex===identityIndex?'???':title):
      game.id==='mission'?(challenge?.prompt[language]??''):
      game.id==='word'||game.id==='charades'||game.id==='draw'?title:title}
    </div>
    <p>{copy.private}</p>
    <button className="primary-button" onClick={revealNext}>{playerIndex===players.length-1?copy.continue:copy.next} <span>↗</span></button>
   </div>}

   {phase==='discussion'&&<div className="session-card">
    <span className="eyebrow">{game.id==='mission'?copy.mission:game.id==='who'?copy.guess:copy.topic}</span>
    <h2>{game.id==='mission'?copy.mission:game.id==='who'?players[identityIndex]?.name:copy.topic}</h2>
    <p>{game.id==='outside'?copy.noRepeat:game.id==='mission'?(challenge?.missionReveal?.[language]??''):game.id==='who'?copy.answer:copy.vote}</p>
    {game.id==='who'&&<input className="session-input" value={guess} onChange={event=>setGuess(event.target.value)} placeholder={copy.answer}/>}
    <button className="primary-button" onClick={()=>game.id==='who'?submitGuess():startDiscussionVote()}>{game.id==='who'?copy.submit:copy.vote} <span>↗</span></button>
   </div>}

   {phase==='vote-handoff'&&<div className="session-card handoff-card">
    <span className="step-label">{copy.vote} · {voteIndex+1}/{players.length}</span><p>{copy.pass}</p>
    <strong className="handoff-player">{voter.name}</strong><small>{copy.private}</small>
    <button className="primary-button" onClick={()=>setPhase('vote')}>{copy.continue} <span>↗</span></button>
   </div>}

   {phase==='vote'&&<div className="session-card">
    <span className="eyebrow">{copy.vote} · {voteIndex+1}/{players.length}</span><h2>{voter.name}</h2><p>{copy.choose}</p>
    <div className="choice-list">{players.map((person,index)=>(
     <button key={person.id} className={voteChoice===index?'choice selected':'choice'} disabled={voteIndex===index} onClick={()=>setVoteChoice(index)}>
      <span>{person.name}</span><i>{voteChoice===index?'✓':''}</i>
     </button>
    ))}</div>
    <button className="primary-button" disabled={voteChoice===null} onClick={castVote}>{copy.submit} <span>↗</span></button>
   </div>}

   {phase==='guess'&&<div className="session-card">
    <span className="eyebrow">{copy.outsider}</span><h2>{players[outsiderIndex]?.name}</h2><p>{copy.topic}</p>
    <input className="session-input" value={guess} onChange={event=>setGuess(event.target.value)} placeholder={copy.answer}/>
    <button className="primary-button" onClick={submitGuess}>{copy.submit} <span>↗</span></button>
   </div>}

   {phase==='timed'&&<div className="session-card timed-card">
    <span className="eyebrow">{game.name[language]} · {currentPlayer.name}</span>
    <div className="timer-dial"><strong>{timer}</strong><small>{copy.time}</small></div>
    <div className="prompt-panel">{title}</div>
    <p>{game.id==='charades'?copy.private:copy.answer}</p>
    <div className="button-row"><button className="secondary-button" onClick={()=>submitTimedResult(false)}>{copy.skip}</button><button className="primary-button" onClick={()=>submitTimedResult(true)}>{copy.correct}</button></div>
   </div>}

   {phase==='turn-result'&&<div className="session-card">
    <span className="eyebrow">{copy.result}</span><h2>{result}</h2><p>{title}</p>
    <div className="score-strip"><span>{copy.score}</span><strong>{game.id==='word'?(scores[0]??0)+' : '+(scores[1]??0):score}</strong></div>
    <button className="primary-button" onClick={()=>void nextTimedPlayer()}>{playerIndex===players.length-1?copy.newRound:copy.next} <span>↗</span></button>
   </div>}

   {phase==='drawing'&&<div className="session-card drawing-card">
    <span className="eyebrow">{copy.draw} · {timer}s</span><h2>{currentPlayer.name}</h2><p>{title}</p>
    <p className="drawing-hint">{copy.noRepeat}</p>
    <DrawingBoard onClear={()=>undefined}/>
    <button className="primary-button" onClick={()=>{setTimerActive(false);setPhase('draw-review');}}>{copy.finish} <span>↗</span></button>
   </div>}

   {phase==='draw-review'&&<div className="session-card">
    <span className="eyebrow">{copy.result}</span><h2>{copy.draw}</h2><p>{title}</p>
    <div className="button-row"><button className="secondary-button" onClick={()=>completeDrawing(false)}>{copy.no}</button><button className="primary-button" onClick={()=>completeDrawing(true)}>{copy.yes}</button></div>
   </div>}

   {phase==='clues'&&<div className="session-card case-card">
    <span className="eyebrow">{copy.case} · {clueIndex+1}/{clues.length}</span><h2>{title}</h2><p>{challenge?.prompt[language]}</p>
    <div className="clue-panel"><small>{copy.clue} {clueIndex+1}</small><strong>{clues[clueIndex]?.[language]}</strong></div>
    <button className="primary-button" onClick={()=>clueIndex<clues.length-1?setClueIndex(index=>index+1):setPhase('suspects')}>{clueIndex<clues.length-1?copy.nextClue:copy.suspect} <span>↗</span></button>
   </div>}

   {phase==='suspects'&&<div className="session-card">
    <span className="eyebrow">{copy.suspect}</span><h2>{title}</h2>
    <div className="choice-list">{suspects.map(item=><button className="choice choice--detail" key={item.id} onClick={()=>currentSuspect(item.id)}><span><strong>{item.name[language]}</strong><small>{item.detail[language]}</small></span><i>›</i></button>)}</div>
   </div>}

   {phase==='sequence-show'&&<div className="session-card">
    <span className="eyebrow">{copy.memory}</span><h2>{title}</h2><p>{copy.noRepeat}</p>
    <div className="memory-sequence">{sequence.map((item,index)=><span key={index}><small>{index+1}</small>{item}</span>)}</div>
    <button className="primary-button" onClick={()=>{setMemoryIndex(0);setPhase('sequence-play');}}>{copy.continue} <span>↗</span></button>
   </div>}

   {phase==='sequence-play'&&<div className="session-card">
    <span className="eyebrow">{copy.memory} · {memoryIndex+1}/{sequence.length}</span><h2>{copy.guess}</h2>
    <div className="memory-options">{memoryChoices.map(item=><button key={item} onClick={()=>chooseMemory(item)}>{item}</button>)}</div>
   </div>}

   {phase==='letter-play'&&<div className="session-card">
    <span className="eyebrow">{copy.letter} · {playerIndex+1}/{players.length}</span><h2>{currentPlayer.name}</h2>
    <div className="letter-challenge"><small>{copy.category}</small><strong>{challenge?.letter?.[language]}</strong><p>{challenge?.prompt[language]}</p></div>
    <input className="session-input" value={answer} onChange={event=>{setAnswer(event.target.value);setError('');}} placeholder={copy.answer}/>
    {error&&<p className="validation-message">{error}</p>}
    <button className="primary-button" disabled={!answer.trim()} onClick={submitLetter}>{copy.submit} <span>↗</span></button>
   </div>}

   {phase==='letter-review'&&<div className="session-card">
    <span className="eyebrow">{copy.review}</span><h2>{challenge?.prompt[language]}</h2>
    <div className="review-list">{answers.map((item,index)=><button key={item.playerId} className={item.accepted?'review-row accepted':'review-row'} onClick={()=>setAnswers(rows=>rows.map((row,i)=>i===index?{...row,accepted:!row.accepted}:row))}><span><strong>{item.playerName}</strong><small>{item.text}</small></span><i>{item.accepted?copy.accept:copy.reject}</i></button>)}</div>
    <button className="primary-button" onClick={finishLetter}>{copy.finish} <span>↗</span></button>
   </div>}

   {phase==='result'&&<div className="session-card result-card">
    <span className="result-spark">✦</span><span className="eyebrow">{copy.result} · FABLE</span><h2>{result||copy.result}</h2>
    {challenge?.solution&&<div className="solution-panel"><small>{copy.solution}</small><p>{challenge.solution[language]}</p></div>}
    {game.id==='outside'&&<p>{copy.topic}: {challenge?.title[language]}</p>}
    <div className="score-strip"><span>{copy.score}</span><strong>{score}</strong></div>
    <button className="primary-button" onClick={()=>void drawNext()}>{copy.newRound} <span>↗</span></button>
    <button className="text-button" onClick={onExit}>{copy.backGames}</button>
   </div>}

   <footer className="session-footer">
    <span>{copy.remaining}: {remaining}</span><span>{copy.round} {cycle}</span>
   </footer>
  </section>
 );
}