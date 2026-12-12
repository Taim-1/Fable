import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ContentCard, ContentItem, GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import { createCountdownDeadline, getCountdownRemaining } from '@/core/countdown';
import { UniquePool } from '@/core/unique-pool';
import { OutsideAllPool } from '@/core/outside-all-pool';
import { getContentBank } from '@/data/content';
import { getOutsideSelectionPackStatus, getOutsideStarterBank, loadOutsideCategoryBank, loadOutsideSelectionBank, releaseOutsideCategoryBank, type OutsideCategoryPackStatus } from '@/data/outside-loader';
import { messages } from '@/i18n/messages';
import { selectOutsider, resolveOutsiderVote, isOutsideGuessCorrect } from '@/games/outside/rules';
import { selectIdentityPlayer, evaluateIdentityGuess, advanceIdentityHandoff } from '@/games/who/rules';
import { scoreCharade } from '@/games/charades/rules';
import { appendDrawingHistory, scoreDrawing, selectDrawingPlayer } from '@/games/draw/rules';
import { isVoteTargetDisabled, tallyMostLikelyVotes } from '@/games/most-likely/rules';
import { isRetryableChainInput, validateNextWord } from '@/games/word-chain/rules';
import { OUTSIDE_CATEGORIES, type OutsideSelectionId } from '@/data/outside-categories';
import { GameArt } from '@/app/components/GameArt';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';
import { MafiaSession } from '@/app/session/MafiaSession';

type Phase =
 | 'loading'|'intro'|'handoff'|'reveal'|'discussion'|'vote-handoff'|'vote'|'guess'
 | 'timed'|'turn-result'|'drawing'|'draw-review'|'chain-play'|'chain-result'|'category-select'|'who-question'|'who-answer'|'who-response'|'who-guess'|'result';

interface Props {
 readonly game:GameDefinition;
 readonly players:readonly Player[];
 readonly language:Language;
 readonly onExit:()=>void;
 readonly onAward:(playerName:string,points:number,gameId:GameDefinition['id'])=>void;
 readonly tournament:readonly PlayerTournamentScore[];
 readonly onResetTournament:()=>boolean;
}

function DrawingBoard({onSnapshot,language}:{readonly onSnapshot:(image:string)=>void;readonly language:Language}):JSX.Element {
 const ref=useRef<HTMLCanvasElement|null>(null);
 const drawing=useRef(false);
 const previous=useRef<{x:number;y:number}|null>(null);
 const history=useRef<ImageData[]>([]);
 const future=useRef<ImageData[]>([]);
 const [color,setColor]=useState('#F2DCC1');
 const [brushSize,setBrushSize]=useState(7);
 const [tool,setTool]=useState<'brush'|'eraser'>('brush');
 const [canUndo,setCanUndo]=useState(false);
 const [canRedo,setCanRedo]=useState(false);
 const palette=['#F2DCC1','#FFFFFF','#D6B66F','#D99A9A','#87B9B0','#8FA9D7'];
 const labels={
  ar:{canvas:'لوحة الرسم',palette:'ألوان الرسم',brush:'قلم',eraser:'ممحاة',undo:'تراجع',redo:'إعادة',clear:'مسح',size:'حجم القلم',shade:'اللون'},
  en:{canvas:'Drawing board',palette:'Drawing colors',brush:'Brush',eraser:'Eraser',undo:'Undo',redo:'Redo',clear:'Clear',size:'Brush size',shade:'Color'},
  fr:{canvas:'Tableau de dessin',palette:'Couleurs du dessin',brush:'Pinceau',eraser:'Gomme',undo:'Annuler',redo:'Rétablir',clear:'Effacer',size:'Taille du pinceau',shade:'Couleur'},
  es:{canvas:'Lienzo de dibujo',palette:'Colores de dibujo',brush:'Pincel',eraser:'Borrador',undo:'Deshacer',redo:'Rehacer',clear:'Limpiar',size:'Tamaño del pincel',shade:'Color'},
 }[language];
 const publish=()=>{if(ref.current)onSnapshot(ref.current.toDataURL('image/png'));};
 const getPoint=(event:PointerEvent<HTMLCanvasElement>)=>{
  const rect=event.currentTarget.getBoundingClientRect();
  if(rect.width<=0||rect.height<=0)return null;
  const x=(event.clientX-rect.left)*event.currentTarget.width/rect.width;
  const y=(event.clientY-rect.top)*event.currentTarget.height/rect.height;
  return {x:Math.max(0,Math.min(event.currentTarget.width,x)),y:Math.max(0,Math.min(event.currentTarget.height,y))};
 };
 const remember=(ctx:CanvasRenderingContext2D)=>{
  appendDrawingHistory(history.current,ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height));
  future.current=[];
  setCanUndo(history.current.length>0);
  setCanRedo(false);
 };
 const begin=(event:PointerEvent<HTMLCanvasElement>)=>{
  const canvas=event.currentTarget;
  const ctx=canvas.getContext('2d');
  const point=getPoint(event);
  if(!ctx||!point)return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  remember(ctx);
  drawing.current=true;
  previous.current=point;
  const width=tool==='eraser'?Math.max(16,brushSize*2.5):brushSize;
  ctx.save();
  ctx.globalCompositeOperation=tool==='eraser'?'destination-out':'source-over';
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.arc(point.x,point.y,width/2,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
 };
 const move=(event:PointerEvent<HTMLCanvasElement>)=>{
  if(!drawing.current)return;
  const canvas=event.currentTarget;
  const ctx=canvas.getContext('2d');
  const point=getPoint(event);
  const from=previous.current;
  if(!ctx||!point||!from)return;
  const width=tool==='eraser'?Math.max(16,brushSize*2.5):brushSize;
  ctx.save();
  ctx.globalCompositeOperation=tool==='eraser'?'destination-out':'source-over';
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(from.x,from.y);
  ctx.lineTo(point.x,point.y);
  ctx.stroke();
  ctx.restore();
  previous.current=point;
 };
 const stop=()=>{
  drawing.current=false;
  previous.current=null;
  publish();
 };
 const undo=()=>{
  const canvas=ref.current;
  const ctx=canvas?.getContext('2d');
  const previousState=history.current.pop();
  if(!canvas||!ctx||!previousState)return;
  future.current.push(ctx.getImageData(0,0,canvas.width,canvas.height));
  ctx.putImageData(previousState,0,0);
  setCanUndo(history.current.length>0);
  setCanRedo(future.current.length>0);
  publish();
 };
 const redo=()=>{
  const canvas=ref.current;
  const ctx=canvas?.getContext('2d');
  const nextState=future.current.pop();
  if(!canvas||!ctx||!nextState)return;
  appendDrawingHistory(history.current,ctx.getImageData(0,0,canvas.width,canvas.height));
  ctx.putImageData(nextState,0,0);
  setCanUndo(history.current.length>0);
  setCanRedo(future.current.length>0);
  publish();
 };
 const clear=()=>{
  const canvas=ref.current;
  const ctx=canvas?.getContext('2d');
  if(!canvas||!ctx)return;
  remember(ctx);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  publish();
 };
 return <div className="drawing-area">
  <div className="drawing-tools">
   <div className="drawing-toolbar" role="group" aria-label={labels.palette}>
    <span className="drawing-toolbar-label">{labels.shade}</span>
    {palette.map(shade=><button type="button" key={shade} className={'drawing-color'+(color===shade?' selected':'')} style={{backgroundColor:shade}} aria-label={labels.shade+' '+(palette.indexOf(shade)+1)} aria-pressed={color===shade} onClick={()=>{setColor(shade);setTool('brush');}}/>)}
   </div>
   <div className="drawing-toolbar" role="group" aria-label={labels.size}>
    <span className="drawing-toolbar-label">{labels.size}</span>
    {[3,7,12].map(size=><button type="button" key={size} className={'drawing-tool-button drawing-size-button'+(brushSize===size?' selected':'')} aria-pressed={brushSize===size} onClick={()=>setBrushSize(size)}><i style={{width:size+3,height:size+3}}/></button>)}
   </div>
   <div className="drawing-toolbar drawing-actions" role="group">
    <button type="button" className={'drawing-tool-button'+(tool==='brush'?' selected':'')} aria-pressed={tool==='brush'} onClick={()=>setTool('brush')}>{labels.brush}</button>
    <button type="button" className={'drawing-tool-button'+(tool==='eraser'?' selected':'')} aria-pressed={tool==='eraser'} onClick={()=>setTool('eraser')}>{labels.eraser}</button>
    <button type="button" className="drawing-tool-button" disabled={!canUndo} onClick={undo}>{labels.undo}</button>
    <button type="button" className="drawing-tool-button" disabled={!canRedo} onClick={redo}>{labels.redo}</button>
    <button type="button" className="text-button" onClick={clear}>{labels.clear}</button>
   </div>
  </div>
  <canvas ref={ref} width={840} height={500} onPointerDown={begin} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} className="drawing-board" aria-label={labels.canvas}/>
 </div>;
}

export function GameSession(props:Props):JSX.Element {
 if(props.game.id==='mafia')return <MafiaSession game={props.game} players={props.players} language={props.language} onExit={props.onExit} onAward={props.onAward} tournament={props.tournament} onResetTournament={props.onResetTournament}/>
 return <StandardGameSession {...props}/>;
}

function StandardGameSession({game,players,language,onExit,onAward,tournament,onResetTournament}:Props):JSX.Element {
 const copy=messages[language];
 const [selectedCategory,setSelectedCategory]=useState<OutsideSelectionId|null>(null);
 const [outsideCategoryBank,setOutsideCategoryBank]=useState<readonly ContentItem<ContentCard>[]>([]);
 const [outsideReadyCategory,setOutsideReadyCategory]=useState<OutsideSelectionId|null>(null);
 const [outsidePackStatus,setOutsidePackStatus]=useState<OutsideCategoryPackStatus>('loading');
 const bank=useMemo(()=>game.id==='outside'?outsideCategoryBank:getContentBank(game.id,language),[game.id,language,outsideCategoryBank]);
 const categoryBank=useMemo(()=>game.id==='outside'&&selectedCategory&&selectedCategory!=='all'?bank.filter(item=>item.value.category===selectedCategory):bank,[bank,game.id,selectedCategory]);
 const pool=useMemo(()=>new UniquePool<ContentCard>(game.id,game.id==='outside'?(selectedCategory??'unselected'):undefined),[game.id,selectedCategory]);
 const [challenge,setChallenge]=useState<ContentCard|null>(null);
 const [phase,setPhase]=useState<Phase>(game.id==='outside'?'category-select':'loading');
 const [cycle,setCycle]=useState(pool.cycle);
 const [roundNumber,setRoundNumber]=useState(1);
 const [remaining,setRemaining]=useState(pool.remaining(categoryBank));
 const [playerIndex,setPlayerIndex]=useState(0);
 const [outsiderIndex,setOutsiderIndex]=useState(0);
 const [identityIndex,setIdentityIndex]=useState(0);
 const lastOutsiderIndex=useRef<number|null>(null);
 const lastIdentityIndex=useRef<number|null>(null);
 const [votes,setVotes]=useState<readonly number[]>([]);
 const [voteIndex,setVoteIndex]=useState(0);
 const [voteChoice,setVoteChoice]=useState<number|null>(null);
 const [guess,setGuess]=useState('');
 const [answer,setAnswer]=useState('');
 const [privatePassCount,setPrivatePassCount]=useState(0);
 const [score,setScore]=useState(0);
 const [scores,setScores]=useState<readonly number[]>([0,0]);
 const [charadesStreaks,setCharadesStreaks]=useState<Readonly<Record<string,number>>>({});
 const [timer,setTimer]=useState(game.id==='word'?45:60);
 const [timerActive,setTimerActive]=useState(false);
 const timerDeadline=useRef<number|null>(null);
 const timerRemainingRef=useRef(timer);
 const timedResultHandled=useRef(false);
 const voteSubmissionPending=useRef(false);
 const guessSubmissionPending=useRef(false);
 const drawingResultHandled=useRef(false);
 const identityAnswerHandledQuestion=useRef<number|null>(null);
 const chainSubmissionKey=useRef<string|null>(null);
 const [chainWords,setChainWords]=useState<readonly string[]>([]);
 const [error,setError]=useState('');
 const [result,setResult]=useState('');
 const [drawingData,setDrawingData]=useState('');
 const [identityQuestion,setIdentityQuestion]=useState('');
 const [identityCurrentQuestion,setIdentityCurrentQuestion]=useState('');
 const [identityResponse,setIdentityResponse]=useState<boolean|null>(null);
 const [identityQuestionCount,setIdentityQuestionCount]=useState(0);
 const drawEffectKey=useRef<string|null>(null);
 const outsideAllPoolRef=useRef<OutsideAllPool|null>(null);
 const lastDrawingArtist=useRef<number|null>(null);
 
 const currentPlayer=players[playerIndex]??players[0]!;
 const voter=players[voteIndex]??players[0]!;

 const drawNext=useCallback(async(advanceRound=false)=>{
  setPhase('loading');setError('');
  try{
   const drawn=game.id==='outside'&&selectedCategory==='all'
    ?await (outsideAllPoolRef.current?.draw()??Promise.reject(new Error('Outside All pool is not ready.')))
    :await pool.draw(categoryBank);
   if(game.id==='outside'&&selectedCategory==='all')setOutsidePackStatus(getOutsideSelectionPackStatus('all'));
   setChallenge(drawn.item.value);setCycle(drawn.cycle);setRemaining(drawn.remaining);
   setRoundNumber(value=>advanceRound?value+1:1);
   if(game.id==='outside'){const next=selectOutsider(players.length,Math.random,lastOutsiderIndex.current);lastOutsiderIndex.current=next;setOutsiderIndex(next);}
   if(game.id==='who'){const next=selectIdentityPlayer(players.length,Math.random,lastIdentityIndex.current);lastIdentityIndex.current=next;setIdentityIndex(next);}
   setPlayerIndex(0);setVotes([]);setVoteIndex(0);setVoteChoice(null);voteSubmissionPending.current=false;setGuess('');setAnswer('');
   setScore(0);guessSubmissionPending.current=false;drawingResultHandled.current=false;identityAnswerHandledQuestion.current=null;chainSubmissionKey.current=null;setChainWords([]);setDrawingData('');setIdentityQuestion('');setIdentityCurrentQuestion('');setIdentityResponse(null);setIdentityQuestionCount(0);setTimer(game.id==='word'?45:60);
   setTimerActive(false);setResult('');setError('');
   setPhase('intro');
  }catch{setError(copy.noRepeat);setPhase('result');}
 },[pool,categoryBank,game.id,copy.noRepeat,players.length,selectedCategory]);

 useEffect(()=>{
  if(game.id!=='outside'||!selectedCategory){
   outsideAllPoolRef.current?.dispose();
   outsideAllPoolRef.current=null;
   setOutsideReadyCategory(null);
   setOutsidePackStatus('loading');
   setOutsideCategoryBank([]);
   return;
  }
  if(selectedCategory==='all'){
   outsideAllPoolRef.current?.dispose();
   const allPool=new OutsideAllPool({batchSize:12,cacheSize:2,loadCategory:(category)=>loadOutsideCategoryBank(category,language)});
   outsideAllPoolRef.current=allPool;
   setOutsideCategoryBank([]);
   setOutsidePackStatus(getOutsideSelectionPackStatus('all'));
   setOutsideReadyCategory('all');
   return ()=>{
    allPool.dispose();
    if(outsideAllPoolRef.current===allPool)outsideAllPoolRef.current=null;
   };
  }
  outsideAllPoolRef.current?.dispose();
  outsideAllPoolRef.current=null;
  let active=true;
  setOutsidePackStatus('loading');
  void loadOutsideSelectionBank(selectedCategory,language).then(items=>{
   if(active){
    setOutsideCategoryBank(items);
    setOutsidePackStatus(getOutsideSelectionPackStatus(selectedCategory));
    setOutsideReadyCategory(selectedCategory);
   }
  }).catch(()=>{
   if(!active)return;
   const fallback=getOutsideStarterBank(selectedCategory,language);
   setOutsideCategoryBank(fallback);
   setOutsidePackStatus('starter');
   setOutsideReadyCategory(selectedCategory);
  });
  return ()=>{active=false;releaseOutsideCategoryBank(selectedCategory);};
 },[game.id,selectedCategory,language]);

 useEffect(()=>{
  if(game.id==='outside'&&(!selectedCategory||outsideReadyCategory!==selectedCategory)){drawEffectKey.current=null;return;}
  const key=`${game.id}:${selectedCategory??'all'}:${language}`;
  if(drawEffectKey.current===key)return;
  drawEffectKey.current=key;
  void drawNext();
 },[drawNext,game.id,selectedCategory,language,outsideReadyCategory]);
 const timerWasActiveBeforeBackground=useRef(false);
 useEffect(()=>{
  const handleVisibilityChange=()=>{
   if(document.visibilityState==='hidden'){
    timerWasActiveBeforeBackground.current=timerActive;
    if(timerActive){
     const deadline=timerDeadline.current;
     if(deadline!==null){const remaining=getCountdownRemaining(deadline,Date.now());timerRemainingRef.current=remaining;setTimer(remaining);}
     timerDeadline.current=null;
     setTimerActive(false);
    }
    return;
   }
   if(timerWasActiveBeforeBackground.current){
    timerWasActiveBeforeBackground.current=false;
    timerDeadline.current=createCountdownDeadline(timerRemainingRef.current,Date.now());
    setTimerActive(true);
   }
  };
  document.addEventListener('visibilitychange',handleVisibilityChange);
  return ()=>document.removeEventListener('visibilitychange',handleVisibilityChange);
 },[timerActive,timer]);
 useEffect(()=>{timerRemainingRef.current=timer;},[timer]);
 useEffect(()=>{
  if(!timerActive){timerDeadline.current=null;return;}
  if(timer<=0)return;
  if(timerDeadline.current===null)timerDeadline.current=createCountdownDeadline(timer,Date.now());
  const deadline=timerDeadline.current;
  let id:number;
  const tick=()=>{
   const remaining=getCountdownRemaining(deadline,Date.now());
   timerRemainingRef.current=remaining;
   setTimer(remaining);
   if(remaining>0){
    const untilNextSecond=(deadline-Date.now())-(remaining-1)*1000;
    id=window.setTimeout(tick,Math.max(25,untilNextSecond));
   }
  };
  id=window.setTimeout(tick,Math.max(25,(deadline-Date.now())-(timer-1)*1000));
  return ()=>window.clearTimeout(id);
 },[timer,timerActive]);
 useEffect(()=>{
  if(!timerActive||timer!==0||timedResultHandled.current)return;
  timedResultHandled.current=true;
  setTimerActive(false);
  if(game.id==='draw'){
   setPhase('draw-review');
   return;
  }
  if(game.id==='charades'){
   const expiredTurn=scoreCharade(false,charadesStreaks[currentPlayer.id]??0);
   setCharadesStreaks(current=>({...current,[currentPlayer.id]:expiredTurn.nextStreak}));
  }
  setResult(copy.result);
  setPhase('turn-result');
 },[timer,timerActive,game.id,charadesStreaks,currentPlayer.id,copy.result]);

 const timedLength=game.id==='word'?45:60;
 const startRound=()=>{
  setPlayerIndex(game.id==='who'?(identityIndex+1)%players.length:0);
  setPrivatePassCount(0);setIdentityQuestion('');setIdentityCurrentQuestion('');setIdentityResponse(null);setIdentityQuestionCount(0);
  if(game.id==='draw'){const artist=selectDrawingPlayer(players.length,lastDrawingArtist.current);lastDrawingArtist.current=artist;setPlayerIndex(artist);setPhase('handoff');return;}
  if(game.id==='most-likely'){voteSubmissionPending.current=false;setVotes([]);setVoteIndex(0);setVoteChoice(null);setPhase('vote-handoff');return;}
  if(game.id==='word-chain'){setChainWords(challenge?[challenge.title[language]]:[]);setPhase('chain-play');return;}
  setPhase('handoff');
 };

 const continueHandoff=()=>{
  setPhase('reveal');
 };
 const revealNext=()=>{
  if(game.id==='word'||game.id==='charades'||game.id==='draw')timedResultHandled.current=false;
  if(game.id==='word'||game.id==='charades'){setTimer(timedLength);setTimerActive(true);setPhase('timed');return;}
  if(game.id==='draw'){setTimer(timedLength);setTimerActive(true);setPhase('drawing');return;}
  if(game.id==='who'){
   const progress=advanceIdentityHandoff(privatePassCount,players.length);
   setPrivatePassCount(progress.completedHandoffs);
   if(progress.complete){setPhase('who-question');return;}
   setPlayerIndex(index=>(index+1)%players.length);
   setPhase('handoff');return;
  }
  if(playerIndex<players.length-1){setPlayerIndex(index=>index+1);setPhase('handoff');return;}
  setPhase('discussion');
 };

 const startDiscussionVote=()=>{
  voteSubmissionPending.current=false;
  setVotes([]);setVoteIndex(0);setVoteChoice(null);setPhase('vote-handoff');
 };

 const castVote=()=>{
  if(voteChoice===null||voteSubmissionPending.current)return;
  voteSubmissionPending.current=true;
  const next=[...votes,voteChoice];setVotes(next);setVoteChoice(null);
  if(voteIndex<players.length-1){setVoteIndex(index=>index+1);setPhase('vote-handoff');return;}
  if(game.id==='outside'){
   const outcome=resolveOutsiderVote(next,outsiderIndex);
   if(outcome.caught){
    const correctVotes=outcome.counts[outsiderIndex]??0;
    next.forEach((vote,voterIndex)=>{
     if(vote===outsiderIndex&&voterIndex!==vote)onAward(players[voterIndex]?.name??'',2,'outside');
    });
    setScore(correctVotes*2);setResult(copy.caught);setPhase('guess');
   }
   else{if(!outcome.tie){onAward(players[outsiderIndex]?.name??'',2,'outside');setScore(2);}setResult(outcome.tie?copy.tie:copy.escaped);setPhase('result');}
  }else if(game.id==='most-likely'){
   const tally=tallyMostLikelyVotes(next,players.length);
   const winner=tally.winners.length===1?players[tally.winners[0]!] : undefined;
   setScore(winner?tally.votesForWinner:0);
   if(winner)onAward(winner.name,Math.max(1,tally.votesForWinner),'most-likely');
   setResult(winner?(language==='ar'?'الأغلب هو '+winner.name:language==='fr'?winner.name+' est le plus choisi':language==='es'?winner.name+' recibió más votos':winner.name+' got the most votes'):copy.tie);
   setPhase('result');
  }else{
   setResult(copy.result);setPhase('result');
  }
 };

 const submitGuess=()=>{
  if(guessSubmissionPending.current)return;
  guessSubmissionPending.current=true;
  const correct=game.id==='outside'
   ? isOutsideGuessCorrect(guess,challenge?.title[language]??'',language)
   : evaluateIdentityGuess(guess,challenge?.title[language]??'',language);
  setResult(correct?copy.correct:copy.no);setScore(value=>value+(correct?3:0));
  if(correct){const scorer=players[game.id==='outside'?outsiderIndex:identityIndex];if(scorer)onAward(scorer.name,3,game.id);}
  setPhase('result');
 };
 const askIdentityQuestion=()=>{
  const question=identityQuestion.trim();
  if(!question)return;
  setIdentityCurrentQuestion(question);setIdentityQuestion('');setPhase('who-answer');
 };
 const answerIdentityQuestion=(yes:boolean)=>{
  if(identityAnswerHandledQuestion.current===identityQuestionCount)return;
  identityAnswerHandledQuestion.current=identityQuestionCount;
  setIdentityResponse(yes);setIdentityQuestionCount(count=>count+1);setPhase('who-response');
 };
 const continueIdentityQuestions=()=>{
  setIdentityResponse(null);setPhase(identityQuestionCount>=5?'who-guess':'who-question');
 };

 const submitTimedResult=(correct:boolean)=>{
  if(timedResultHandled.current)return;
  timedResultHandled.current=true;
  setTimerActive(false);
  const charadeOutcome=game.id==='charades'
   ?scoreCharade(correct,charadesStreaks[currentPlayer.id]??0)
   :null;
  if(charadeOutcome){
   setCharadesStreaks(current=>({...current,[currentPlayer.id]:charadeOutcome.nextStreak}));
  }
  const points=correct?(charadeOutcome?.points??1):0;
  if(points>0){
   setScore(value=>value+points);
   onAward(currentPlayer.name,points,game.id);
  }
  if(game.id==='word')setScores(value=>{
   const next:[number,number]=[value[0]??0,value[1]??0];
   next[playerIndex%2]=(next[playerIndex%2]??0)+(correct?1:0);
   return next;
  });
  setResult(correct?copy.correct:copy.result);setPhase('turn-result');
 };

 const nextTimedPlayer=async()=>{
  if(playerIndex<players.length-1){
   try{
    const drawn=await pool.draw(categoryBank);
    setChallenge(drawn.item.value);
    setCycle(drawn.cycle);
    setRemaining(drawn.remaining);
    setPlayerIndex(value=>value+1);
    setTimer(timedLength);
    setTimerActive(false);
    setPhase('handoff');
   }catch{
    setError(copy.noRepeat);
    setResult(copy.noRepeat);
    setPhase('result');
   }
   return;
  }
  await drawNext(true);
 };

 const submitChainWord=()=>{
  const value=answer.trim();
  if(!value){setError(copy.enterWord);return;}
  const submissionKey=`${roundNumber}:${chainWords.length}:${playerIndex}`;
  if(chainSubmissionKey.current===submissionKey)return;
  const previous=chainWords[chainWords.length-1]??'';
  const validation=validateNextWord(value,previous,chainWords,language);
  if(isRetryableChainInput(validation)){
   setError(validation==='empty'?copy.enterWord:validation==='letters-only'?copy.lettersOnly:copy.oneWordOnly);
   return;
  }
  // Lock this turn only after retryable input validation has passed.
  chainSubmissionKey.current=submissionKey;
  if(validation!=='valid'){
   setResult(validation==='multiple-words'
    ?copy.oneWordOnly
    :validation==='duplicate'
      ?(language==='ar'?'تكررت الكلمة عند '+currentPlayer.name:language==='fr'?'Mot répété par '+currentPlayer.name:language==='es'?'Palabra repetida por '+currentPlayer.name:currentPlayer.name+' repeated a word')
      :(language==='ar'?'انتهت السلسلة عند '+currentPlayer.name:language==='fr'?'La chaîne s’arrête avec '+currentPlayer.name:language==='es'?'La cadena termina con '+currentPlayer.name:'The chain ends with '+currentPlayer.name));
   setPhase('chain-result');return;
  }
  const next=[...chainWords,value];setChainWords(next);setAnswer('');setError('');onAward(currentPlayer.name,1,'word-chain');
  setPlayerIndex(index=>(index+1)%players.length);
 };
 const completeDrawing=(guessed:boolean)=>{
  if(drawingResultHandled.current)return;
  drawingResultHandled.current=true;
  const outcome=scoreDrawing(guessed);
  setScore(value=>value+outcome.points);if(guessed)onAward(currentPlayer.name,outcome.points,'draw');setResult(guessed?copy.correct:copy.no);setPhase('result');
 };

 const art=<GameArt gameId={game.id}/>;
 const title=challenge?.title[language]??game.name[language];
 const outsiderText=language==='ar'?'أنت برا السالفة':language==='fr'?'Tu es l’intrus':language==='es'?'Eres el infiltrado':'You are the outsider';
 
 return (
  <section className="session-screen">
   <header className="session-topbar">
    <button className="back-button" onClick={onExit}><span>‹</span>{copy.backGames}</button>
    <div className="session-brand"><img className="session-brand-mark" src="/brand/fable-mark.svg" alt=""/><img className="session-brand-wordmark" src="/brand/fable-wordmark.svg" alt="FABLE"/></div>
    <span className="session-cycle">{String(cycle).padStart(2,'0')}</span>
   </header>

   <div className="session-title-row">
    {art}<div><span className="eyebrow">{game.id==='outside'&&selectedCategory?(selectedCategory==='all'?copy.allCategories:OUTSIDE_CATEGORIES.find(item=>item.id===selectedCategory)?.title[language]):(language==='ar'?'من ألعاب FABLE':language==='fr'?'JEU FABLE':language==='es'?'JUEGO FABLE':'FABLE ORIGINAL')}</span><h1>{game.name[language]}</h1></div>
   </div>
   <GameRulesPanel gameId={game.id} language={language}/>

   {phase==='category-select'&&<div className="session-card category-select-card">
    <span className="eyebrow">{copy.category} · 9</span><h2>{copy.chooseCategory}</h2>
    <p>{game.description[language]}</p>
    <div className="outside-category-grid">{OUTSIDE_CATEGORIES.map(category=>(
     <button type="button" key={category.id} className="outside-category-card" onClick={()=>{setSelectedCategory(category.id);setPhase('loading');}}>
      <img src={category.image} alt="" loading="lazy"/><span><strong>{category.title[language]}</strong><small>{category.description[language]}</small></span><i aria-hidden="true">↗</i>
     </button>
    ))}<button type="button" className="outside-category-card outside-category-card--all" onClick={()=>{setSelectedCategory('all');setPhase('loading');}}>
      <img src="/categories/all.svg" alt="" loading="lazy"/><span><strong>{copy.allCategories}</strong><small>{copy.allCategoriesDescription}</small></span><i aria-hidden="true">↗</i>
    </button></div>
   </div>}

   {phase==='loading'&&<div className="session-card"><span className="loader-orbit"/><p>{copy.loading}</p></div>}

   {phase==='intro'&&<div className="session-card session-intro">
    <span className="session-emblem">✦</span><span className="eyebrow">{copy.round} · {roundNumber}</span>
    <h2>{game.name[language]}</h2><p>{game.description[language]}</p>
    <div className="session-note">{copy.noRepeat}</div>
    {game.id==='outside'&&<div className={'outside-pack-status outside-pack-status--'+outsidePackStatus} role="status">{outsidePackStatus==='complete'?copy.outsidePackReady:outsidePackStatus==='loading'?copy.outsidePackLoading:copy.outsidePackStarter}</div>}
    <button className="primary-button" onClick={startRound}>{copy.start} <span>↗</span></button>
   </div>}

   {phase==='handoff'&&<div className="session-card handoff-card">
    <span className="step-label">{game.name[language]} · {playerIndex+1}/{players.length}</span>
    <p>{copy.pass}</p><strong className="handoff-player">{currentPlayer.name}</strong>
    <small>{copy.private}</small>
    <button className="primary-button" onClick={continueHandoff}>{copy.reveal} <span>↗</span></button>
   </div>}

   {phase==='reveal'&&<div className="session-card private-card">
    <span className="eyebrow">{game.id==='outside'?copy.topic:game.id==='who'?copy.guess:game.name[language]}</span>
    <h2>{currentPlayer.name}</h2>
    <div className="private-content">
     {game.id==='outside'?(playerIndex===outsiderIndex?outsiderText:title):
      game.id==='who'?(playerIndex===identityIndex?'???':title):
            game.id==='word'||game.id==='charades'||game.id==='draw'?title:title}
    </div>
    <p>{copy.private}</p>
    <button className="primary-button" onClick={revealNext}>{playerIndex===players.length-1?copy.continue:copy.next} <span>↗</span></button>
   </div>}

   {phase==='discussion'&&<div className="session-card">
    <span className="eyebrow">{copy.topic}</span><h2>{copy.topic}</h2><p>{copy.noRepeat}</p>
    <button className="primary-button" onClick={startDiscussionVote}>{copy.vote} <span>↗</span></button>
   </div>}

   {phase==='who-question'&&<div className="session-card">
    <span className="eyebrow">{copy.guess} · {identityQuestionCount+1}/5</span><h2>{players[identityIndex]?.name}</h2><p>{copy.askQuestion}</p>
    <input className="session-input" value={identityQuestion} onChange={event=>setIdentityQuestion(event.target.value)} placeholder={copy.askQuestion}/>
    <button className="primary-button" disabled={!identityQuestion.trim()} onClick={askIdentityQuestion}>{copy.submit} <span>↗</span></button>
   </div>}
   {phase==='who-answer'&&<div className="session-card">
    <span className="eyebrow">{copy.groupAnswer}</span><h2>{identityCurrentQuestion}</h2><p>{copy.groupAnswer}</p>
    <div className="button-row"><button className="secondary-button" onClick={()=>answerIdentityQuestion(false)}>{copy.no}</button><button className="primary-button" onClick={()=>answerIdentityQuestion(true)}>{copy.yes}</button></div>
   </div>}
   {phase==='who-response'&&<div className="session-card">
    <span className="eyebrow">{copy.answer} · {identityQuestionCount}/5</span><h2>{identityCurrentQuestion}</h2>
    <div className="private-content">{identityResponse?copy.yes:copy.no}</div>
    <button className="primary-button" onClick={continueIdentityQuestions}>{copy.continue} <span>↗</span></button>
   </div>}
   {phase==='who-guess'&&<div className="session-card">
    <span className="eyebrow">{copy.finalGuess}</span><h2>{players[identityIndex]?.name}</h2><p>{copy.finalGuess}</p>
    <input className="session-input" value={guess} onChange={event=>setGuess(event.target.value)} placeholder={copy.answer}/>
    <button className="primary-button" disabled={!guess.trim()} onClick={submitGuess}>{copy.submit} <span>↗</span></button>
   </div>}

   {phase==='vote-handoff'&&<div className="session-card handoff-card">
    <span className="step-label">{copy.vote} · {voteIndex+1}/{players.length}</span><p>{copy.pass}</p>
    <strong className="handoff-player">{voter.name}</strong><small>{copy.private}</small>
    <button className="primary-button" onClick={()=>{voteSubmissionPending.current=false;setPhase('vote')}}>{copy.continue} <span>↗</span></button>
   </div>}

   {phase==='vote'&&<div className="session-card">
    <span className="eyebrow">{copy.vote} · {voteIndex+1}/{players.length}</span><h2>{voter.name}</h2><p>{game.id==='most-likely'?(challenge?.prompt[language]??''):copy.choose}</p>
    <div className="choice-list">{players.map((person,index)=>(
     <button key={person.id} className={voteChoice===index?'choice selected':'choice'} disabled={isVoteTargetDisabled(game.id,voteIndex,index)} onClick={()=>setVoteChoice(index)}>
      <span>{person.name}</span><i>{voteChoice===index?'✓':''}</i>
     </button>
    ))}</div>
    <button className="primary-button" disabled={voteChoice===null} onClick={castVote}>{copy.submit} <span>↗</span></button>
   </div>}

   {phase==='guess'&&<div className="session-card">
    <span className="eyebrow">{copy.outsider}</span><h2>{players[outsiderIndex]?.name}</h2><p>{copy.topic}</p>
    <input className="session-input" value={guess} onChange={event=>setGuess(event.target.value)} placeholder={copy.answer}/>
    <button className="primary-button" disabled={!guess.trim()} onClick={submitGuess}>{copy.submit} <span>↗</span></button>
   </div>}

   {phase==='timed'&&<div className="session-card timed-card">
    <span className="eyebrow">{game.name[language]} · {currentPlayer.name}</span>
    <div className="timer-dial"><strong>{timer}</strong><small>{copy.time}</small></div>
    <div className="prompt-panel">{title}</div>
    <p>{game.id==='charades'?copy.private:copy.answer}</p>
    <div className="button-row"><button className="secondary-button" onClick={()=>submitTimedResult(false)}>{copy.skip}</button><button className="primary-button" onClick={()=>submitTimedResult(true)}>{copy.correct}</button></div>
   </div>}

   {phase==='turn-result'&&<div className="session-card result-card">
    <span className="result-spark">✦</span><span className="eyebrow">{copy.result} · {copy.round} {roundNumber}</span><h2>{result}</h2><p>{title}</p>
    <div className="score-strip"><span>{copy.score}</span><strong>{game.id==='word'?(scores[0]??0)+' : '+(scores[1]??0):score}</strong></div>
    {game.id==='charades'&&<div className="score-strip"><span>{copy.streak}</span><strong>{charadesStreaks[currentPlayer.id]??0}</strong></div>}
    {tournament.length>0&&<div className="result-list tournament-result-list">{tournament.slice(0,5).map((entry,index)=><div key={entry.playerName}><span>{index+1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}
    {playerIndex===players.length-1
      ? <RoundCompletionActions
     language={language}
     onRepeatGame={()=>void drawNext(true)}
     onChangeGame={onExit}
     onRestartNight={()=>{if(onResetTournament())onExit();}}
    />
      : <button className="primary-button" onClick={()=>void nextTimedPlayer()}>{copy.next} <span>↗</span></button>}
   </div>}

   {phase==='drawing'&&<div className="session-card drawing-card">
    <span className="eyebrow">{copy.draw} · {timer}s</span><h2>{currentPlayer.name}</h2><p>{title}</p>
    <p className="drawing-hint">{copy.noRepeat}</p>
    <DrawingBoard language={language} onSnapshot={setDrawingData}/>
    <button className="primary-button" onClick={()=>{setTimerActive(false);setPhase('draw-review');}}>{copy.finish} <span>↗</span></button>
   </div>}

   {phase==='draw-review'&&<div className="session-card">
    <span className="eyebrow">{copy.result}</span><h2>{copy.draw}</h2><p>{title}</p>
    {drawingData&&<img className="drawing-preview" src={drawingData} alt={copy.draw}/>}
    <div className="button-row"><button className="secondary-button" onClick={()=>completeDrawing(false)}>{copy.no}</button><button className="primary-button" onClick={()=>completeDrawing(true)}>{copy.yes}</button></div>
   </div>}

   {phase==='chain-play'&&<div className="session-card">
    <span className="eyebrow">{game.name[language]} · {currentPlayer.name}</span>
    <h2>{language==='ar'?'آخر كلمة':language==='fr'?'Dernier mot':language==='es'?'Última palabra':'Last word'}</h2>
    <div className="prompt-panel">{chainWords[chainWords.length-1]??challenge?.title[language]}</div>
    <p>{challenge?.prompt[language]}</p>
    <input className="session-input" value={answer} onChange={event=>{setAnswer(event.target.value);setError('');}} placeholder={copy.answer}/>
    {error&&<p className="validation-message">{error}</p>}
    <button className="primary-button" disabled={!answer.trim()} onClick={submitChainWord}>{copy.submit} <span>↗</span></button>
   </div>}
   {phase==='chain-result'&&<div className="session-card result-card">
    <span className="result-spark">✦</span><span className="eyebrow">{copy.result} · {copy.round} {roundNumber}</span><h2>{result}</h2>
    <div className="review-list">{chainWords.map((item,index)=><div className="review-row accepted" key={index}><span><strong>{String(index+1).padStart(2,'0')}</strong><small>{item}</small></span></div>)}</div>
    <div className="score-strip"><span>{copy.score}</span><strong>{Math.max(0,chainWords.length-1)}</strong></div>
    {tournament.length>0&&<div className="result-list tournament-result-list">{tournament.slice(0,5).map((entry,index)=><div key={entry.playerName}><span>{index+1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}
    <RoundCompletionActions
     language={language}
     onRepeatGame={()=>void drawNext(true)}
     onChangeGame={onExit}
     onRestartNight={()=>{if(onResetTournament())onExit();}}
    />
   </div>}

   {phase==='result'&&<div className="session-card result-card">
    <span className="result-spark">✦</span><span className="eyebrow">{copy.result} · {copy.round} {roundNumber} · FABLE</span><h2>{result||copy.result}</h2>
    {game.id==='outside'&&<p>{copy.topic}: {challenge?.title[language]}</p>}
    {game.id==='most-likely'&&<p>{challenge?.prompt[language]}</p>}
    {game.id==='draw'&&drawingData&&<img className="drawing-preview" src={drawingData} alt={copy.draw}/>}
    <div className="score-strip"><span>{copy.score}</span><strong>{score}</strong></div>
    {tournament.length>0&&<div className="result-list tournament-result-list">{tournament.slice(0,5).map((entry,index)=><div key={entry.playerName}><span>{index+1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}
    <RoundCompletionActions
     language={language}
     onRepeatGame={()=>void drawNext(true)}
     onChangeGame={onExit}
     onRestartNight={()=>{if(onResetTournament())onExit();}}
    />
   </div>}

   {phase!=='category-select'&&<footer className="session-footer">
    {game.id!=='outside'&&<span>{copy.remaining}: {remaining}</span>}<span>{copy.round} {cycle}</span>
   </footer>}
  </section>
 );
}