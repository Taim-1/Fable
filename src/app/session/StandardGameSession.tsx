import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { ContentCard, ContentItem } from '@/domain/types';
import type { OutsideCategoryPackStatus } from '@/data/outside-loader';
import { createCountdownDeadline, getCountdownRemaining } from '@/core/countdown';
import { UniquePool } from '@/core/unique-pool';
import { messages } from '@/i18n/messages';
import type { OutsideAllPoolLike, StandardGameSessionProps } from './session-types';
import type { OutsideSelectionId } from '@/data/outside-categories';
import { FableTopBar } from '@/app/components/FableTopBar';
import { GameHero } from '@/app/components/GameHero';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';
import { useSessionState } from '@/app/session/useSessionState';
import { PRIVATE_REVEAL_TIMEOUT_MS } from '@/core/private-reveal';
import {
  createWordChainSession,
  getWordChainRetryableValidation,
  getWordChainSessionView,
  restoreWordChainSession,
  submitWordChainSession,
} from '@/games/word-chain/session-adapter';
import type { WordChainState } from '@/games/word-chain/engine';
import {
  createMostLikelySession,
  getMostLikelySessionView,
  restoreMostLikelySession,
  submitMostLikelyVote,
} from '@/games/most-likely/session-adapter';
import type { MostLikelyState } from '@/games/most-likely/engine';
import {
  advanceCharadesTurn,
  createCharadesSession,
  getCharadesSessionView,
  resolveCharadesTurn,
  restoreCharadesSession,
} from '@/games/charades/session-adapter';
import type { CharadesState } from '@/games/charades/engine';
import {
  advanceWordTurn,
  createWordSession,
  getWordSessionView,
  resolveWordTurn,
  restoreWordSession,
  startWordRound,
} from '@/games/word/session-adapter';
import type { WordState } from '@/games/word/engine';
import {
  advanceWhoHandoff,
  answerWhoQuestion,
  askWhoQuestion,
  continueWhoQuestions,
  createWhoSession,
  getWhoSessionView,
  restoreWhoSession,
  startWhoRound,
  submitWhoGuess,
} from '@/games/who/session-adapter';
import type { WhoState } from '@/games/who/engine';
import {
  createDrawSession,
  finishDrawDrawing,
  getDrawSessionView,
  resolveDrawResult,
  restoreDrawSession,
  startDrawDrawing,
} from '@/games/draw/session-adapter';
import { DRAWING_DURATION_SECONDS, type DrawState } from '@/games/draw/engine';
import {
 advanceOutsideHandoff,
 createOutsideSession,
 getOutsideSessionView,
 restoreOutsideSession,
 startOutsideRound,
 startOutsideVoting,
 submitOutsideGuess,
 submitOutsideVote,
} from '@/games/outside/session-adapter';
import type { OutsideState } from '@/games/outside/engine';

type Phase =
 | 'loading'|'intro'|'handoff'|'reveal-confirm'|'reveal'|'discussion'|'vote-handoff'|'vote'|'guess'
 | 'timed'|'turn-result'|'drawing'|'draw-review'|'chain-play'|'chain-result'|'category-select'|'who-question'|'who-answer'|'who-response'|'who-guess'|'result';

export function StandardGameSession({sessionId,game,players,language,onExit,onAward,tournament,onResetTournament,features}:StandardGameSessionProps):JSX.Element {
 const copy=messages[language];
 const [selectedCategory,setSelectedCategory]=useSessionState<OutsideSelectionId|null>(sessionId,'standard.selected-category',null);
 const [outsideCategoryBank,setOutsideCategoryBank]=useState<readonly ContentItem<ContentCard>[]>([]);
 const [outsideReadyCategory,setOutsideReadyCategory]=useState<OutsideSelectionId|null>(null);
 const [outsidePackStatus,setOutsidePackStatus]=useState<OutsideCategoryPackStatus>('loading');
 const [gameBank,setGameBank]=useState<readonly ContentItem<ContentCard>[]>([]);
 const [gameBankReady,setGameBankReady]=useState(game.id==='outside');
 const bank=game.id==='outside'?outsideCategoryBank:gameBank;
 useEffect(()=>{
  let active=true;
  if(game.id==='outside'){setGameBank([]);setGameBankReady(true);return ()=>{active=false;};}
  setGameBank([]);setGameBankReady(false);
  void features.loadContentBank().then(items=>{if(active){setGameBank(items);setGameBankReady(true);}})
   .catch(()=>{if(active){setGameBank([]);setGameBankReady(true);}});
  return ()=>{active=false;};
 },[game.id,features.loadContentBank]);
 const categoryBank=useMemo(()=>game.id==='outside'&&selectedCategory&&selectedCategory!=='all'?bank.filter(item=>item.value.category===selectedCategory):bank,[bank,game.id,selectedCategory]);
 const pool=useMemo(()=>new UniquePool<ContentCard>(game.id,game.id==='outside'?(selectedCategory??'unselected'):undefined),[game.id,selectedCategory]);
 const [challenge,setChallenge]=useSessionState<ContentCard|null>(sessionId,'standard.challenge',null);
 const [phase,setPhase]=useSessionState<Phase>(sessionId,'standard.phase',game.id==='outside'?'category-select':'loading');
 const [cycle,setCycle]=useSessionState(sessionId,'standard.cycle',pool.cycle);
 const [roundNumber,setRoundNumber]=useSessionState(sessionId,'standard.round-number',1);
 const [remaining,setRemaining]=useSessionState(sessionId,'standard.remaining',pool.remaining(categoryBank));
 const [playerIndex,setPlayerIndex]=useSessionState(sessionId,'standard.player-index',0);
 const [lastDrawArtistIndex,setLastDrawArtistIndex]=useSessionState<number|null>(sessionId,'standard.last-draw-artist-index',game.id==='draw'&&phase!=='loading'&&phase!=='intro'?playerIndex:null);
 const [outsiderIndex,setOutsiderIndex]=useSessionState(sessionId,'standard.outsider-index',0);
 const [identityIndex,setIdentityIndex]=useSessionState(sessionId,'standard.identity-index',0);
 const lastOutsiderIndex=useRef<number|null>(outsiderIndex);
 const lastIdentityIndex=useRef<number|null>(identityIndex);
 const [votes,setVotes]=useSessionState<readonly number[]>(sessionId,'standard.votes',[]);
 const [voteIndex,setVoteIndex]=useSessionState(sessionId,'standard.vote-index',0);
 const [voteChoice,setVoteChoice]=useSessionState<number|null>(sessionId,'standard.vote-choice',null);
 const [guess,setGuess]=useSessionState(sessionId,'standard.guess','');
 const [answer,setAnswer]=useSessionState(sessionId,'standard.answer','');
 const [privatePassCount,setPrivatePassCount]=useSessionState(sessionId,'standard.private-pass-count',0);
 const [score,setScore]=useSessionState(sessionId,'standard.score',0);
 const [scores,setScores]=useSessionState<readonly number[]>(sessionId,'standard.scores',[0,0]);
 const [charadesStreaks,setCharadesStreaks]=useSessionState<Readonly<Record<string,number>>>(sessionId,'standard.charades-streaks',{});
 const [timer,setTimer]=useSessionState(sessionId,'standard.timer',game.id==='word'?45:60);
 const [timerActive,setTimerActive]=useSessionState(sessionId,'standard.timer-active',false);
 const [timerDeadlineMs,setTimerDeadlineMs]=useSessionState<number|null>(sessionId,'standard.timer-deadline',null);
 const timedResultHandled=useRef(false);
 const voteSubmissionPending=useRef(false);
 const guessSubmissionPending=useRef(false);
 const drawingResultHandled=useRef(false);
 const identityAnswerHandledQuestion=useRef<number|null>(null);
 const chainSubmissionKey=useRef<string|null>(null);
 const [chainWords,setChainWords]=useSessionState<readonly string[]>(sessionId,'standard.chain-words',[]);
 const [wordChainEngineState,setWordChainEngineState]=useSessionState<WordChainState|null>(sessionId,'standard.word-chain-engine-state',null);
 const [mostLikelyEngineState,setMostLikelyEngineState]=useSessionState<MostLikelyState|null>(sessionId,'standard.most-likely-engine-state',null);
 const [charadesEngineState,setCharadesEngineState]=useSessionState<CharadesState|null>(sessionId,'standard.charades-engine-state',null);
 const [wordEngineState,setWordEngineState]=useSessionState<WordState|null>(sessionId,'standard.word-engine-state',null);
 const [whoEngineState,setWhoEngineState]=useSessionState<WhoState|null>(sessionId,'standard.who-engine-state',null);
 const [drawEngineState,setDrawEngineState]=useSessionState<DrawState|null>(sessionId,'standard.draw-engine-state',null);
 const [outsideEngineState,setOutsideEngineState]=useSessionState<OutsideState|null>(sessionId,'standard.outside-engine-state',null);
 const [error,setError]=useSessionState(sessionId,'standard.error','');
 const [result,setResult]=useSessionState(sessionId,'standard.result','');
 const [drawingData,setDrawingData]=useSessionState(sessionId,'standard.drawing-data','');
 const [identityQuestion,setIdentityQuestion]=useSessionState(sessionId,'standard.identity-question','');
 const [identityCurrentQuestion,setIdentityCurrentQuestion]=useSessionState(sessionId,'standard.identity-current-question','');
 const [identityResponse,setIdentityResponse]=useSessionState<boolean|null>(sessionId,'standard.identity-response',null);
 const [identityQuestionCount,setIdentityQuestionCount]=useSessionState(sessionId,'standard.identity-question-count',0);
 const whoActiveSeatIndex=whoEngineState?.phase==='private-handoff'?playerIndex:(whoEngineState?.identitySeatIndex??playerIndex);
 const whoSessionProjection=whoEngineState?getWhoSessionView(whoEngineState,whoActiveSeatIndex):null;
 const whoSessionView=whoSessionProjection?.ok?whoSessionProjection.value:null;
 const outsideSessionProjection=outsideEngineState?getOutsideSessionView(outsideEngineState):null;
 const outsideSessionView=outsideSessionProjection?.ok?outsideSessionProjection.value:null;
 const drawEffectKey=useRef<string|null>(challenge&&phase!=='loading'&&phase!=='category-select'?`${game.id}:${selectedCategory??'all'}:${language}`:null);
 const outsideAllPoolRef=useRef<OutsideAllPoolLike|null>(null);
 const lastDrawingArtist=useRef<number|null>(lastDrawArtistIndex);
 
 const currentPlayer=players[playerIndex]??players[0]!;
 const voter=players[voteIndex]??players[0]!;

 const getCurrentWhoState=()=>{
  if(whoEngineState)return {ok:true as const,value:whoEngineState};
  if(!challenge)return {ok:false as const,error:{code:'invalid-state' as const,message:'The Who Am I? identity card is unavailable.'}};
  return restoreWhoSession(players,challenge.title[language],language,{
   identitySeatIndex: identityIndex,
   currentSeatIndex:playerIndex,
   privatePassCount,
   questionCount:identityQuestionCount,
   phase,
   currentQuestion:identityCurrentQuestion,
   response:identityResponse,
   score,
   guess,
  });
 };

 const getCurrentDrawState=()=>{
  if(drawEngineState)return {ok:true as const,value:drawEngineState};
  const restored=restoreDrawSession(players,playerIndex,phase,score);
  if(restored.ok){
   lastDrawingArtist.current=restored.value.artistSeatIndex;
   setLastDrawArtistIndex(restored.value.artistSeatIndex);
  }
  return restored;
 };

 const getCurrentOutsideState=()=>{
  if(outsideEngineState)return {ok:true as const,value:outsideEngineState};
  if(!challenge)return {ok:false as const,error:{code:'invalid-state' as const,message:'The Outside the Story word card is unavailable.'}};
  return restoreOutsideSession(players,challenge.title[language],language,{
   outsiderIndex,
   currentSeatIndex:playerIndex,
   votes,
   voteIndex,
   phase,
   score,
   guess,
  });
 };

 useEffect(()=>{
  if(game.id!=='who'||whoEngineState||!challenge)return;
  const restored=restoreWhoSession(players,challenge.title[language],language,{
   identitySeatIndex: identityIndex,
   currentSeatIndex:playerIndex,
   privatePassCount,
   questionCount:identityQuestionCount,
   phase,
   currentQuestion:identityCurrentQuestion,
   response:identityResponse,
   score,
   guess,
  });
  if(!restored.ok)return;
  setWhoEngineState(restored.value);
  lastIdentityIndex.current=restored.value.identitySeatIndex;
  setIdentityIndex(restored.value.identitySeatIndex);
  if(restored.value.phase==='private-handoff')setPlayerIndex(restored.value.currentSeatIndex);
  else if(restored.value.phase!=='ready')setPlayerIndex(restored.value.identitySeatIndex);
 },[game.id,whoEngineState,challenge,players,language,identityIndex,playerIndex,privatePassCount,identityQuestionCount,phase,identityCurrentQuestion,identityResponse,score,guess]);

 useEffect(()=>{
  if(game.id!=='outside'||outsideEngineState||!challenge||!selectedCategory||phase==='loading'||phase==='category-select')return;
  const restored=restoreOutsideSession(players,challenge.title[language],language,{
   outsiderIndex,
   currentSeatIndex:playerIndex,
   votes,
   voteIndex,
   phase,
   score,
   guess,
  });
  if(!restored.ok){
   setError(copy.result);
   return;
  }
  setOutsideEngineState(restored.value);
  setOutsiderIndex(restored.value.outsiderSeatIndex);
  lastOutsiderIndex.current=restored.value.outsiderSeatIndex;
  if(restored.value.phase==='private-handoff')setPlayerIndex(restored.value.currentSeatIndex);
  if(restored.value.phase==='voting')setVoteIndex(restored.value.currentSeatIndex);
 },[game.id,outsideEngineState,challenge,selectedCategory,players,language,outsiderIndex,playerIndex,votes,voteIndex,phase,score,guess,copy.result]);

 useEffect(()=>{
  if(phase!=='reveal')return;
  const conceal=()=>setPhase('handoff');
  const timeout=window.setTimeout(conceal,PRIVATE_REVEAL_TIMEOUT_MS);
  const handleVisibilityChange=()=>{if(document.visibilityState==='hidden')conceal();};
  document.addEventListener('visibilitychange',handleVisibilityChange);
  window.addEventListener('pagehide',conceal);
  return ()=>{
   window.clearTimeout(timeout);
   document.removeEventListener('visibilitychange',handleVisibilityChange);
   window.removeEventListener('pagehide',conceal);
  };
 },[phase,playerIndex]);

 const drawNext=useCallback(async(advanceRound=false)=>{
  setPhase('loading');setError('');
  try{
   const drawn=game.id==='outside'&&selectedCategory==='all'
    ?await (outsideAllPoolRef.current?.draw()??Promise.reject(new Error('Outside All pool is not ready.')))
    :await pool.draw(categoryBank);
   if(game.id==='outside'&&selectedCategory==='all')setOutsidePackStatus(features.outside!.getSelectionPackStatus('all'));
   setChallenge(drawn.item.value);setCycle(drawn.cycle);setRemaining(drawn.remaining);
   setRoundNumber(value=>advanceRound?value+1:1);
   let nextOutsideEngineState:OutsideState|null=null;
   if(game.id==='outside'){
    const created=createOutsideSession(players,drawn.item.value.title[language],language,lastOutsiderIndex.current,()=>Math.random());
    if(!created.ok)throw new Error(created.error.message);
    nextOutsideEngineState=created.value;
    lastOutsiderIndex.current=created.value.outsiderSeatIndex;
    setOutsiderIndex(created.value.outsiderSeatIndex);
   }
   if(game.id==='who'){
    const created=createWhoSession(players,drawn.item.value.title[language],language,lastIdentityIndex.current,()=>Math.random());
    if(!created.ok)throw new Error(created.error.message);
    lastIdentityIndex.current=created.value.identitySeatIndex;
    setIdentityIndex(created.value.identitySeatIndex);
    setWhoEngineState(created.value);
   }
   setPlayerIndex(0);setVotes([]);setVoteIndex(0);setVoteChoice(null);voteSubmissionPending.current=false;setGuess('');setAnswer('');
   setScore(0);guessSubmissionPending.current=false;drawingResultHandled.current=false;identityAnswerHandledQuestion.current=null;chainSubmissionKey.current=null;setChainWords([]);setWordChainEngineState(null);setMostLikelyEngineState(null);setCharadesEngineState(null);setWhoEngineState(null);setDrawEngineState(null);setOutsideEngineState(nextOutsideEngineState);setDrawingData('');setIdentityQuestion('');setIdentityCurrentQuestion('');setIdentityResponse(null);setIdentityQuestionCount(0);setTimer(game.id==='word'?45:60);
   setTimerActive(false);setResult('');setError('');
   setPhase('intro');
  }catch{setError(copy.noRepeat);setPhase('result');}
 },[pool,categoryBank,game.id,copy.noRepeat,players.length,selectedCategory,language]);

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
   const allPool=features.outside!.createAllPool(language);
   outsideAllPoolRef.current=allPool;
   setOutsideCategoryBank([]);
   setOutsidePackStatus(features.outside!.getSelectionPackStatus('all'));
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
  void features.outside!.loadSelectionBank(selectedCategory,language).then(items=>{
   if(active){
    setOutsideCategoryBank(items);
    setOutsidePackStatus(features.outside!.getSelectionPackStatus(selectedCategory));
    setOutsideReadyCategory(selectedCategory);
   }
  }).catch(()=>{
   if(!active)return;
   const fallback=features.outside!.getStarterBank(selectedCategory,language);
   setOutsideCategoryBank(fallback);
   setOutsidePackStatus('starter');
   setOutsideReadyCategory(selectedCategory);
  });
  return ()=>{active=false;features.outside!.releaseCategoryBank(selectedCategory);};
 },[game.id,selectedCategory,language]);

 useEffect(()=>{
  if(game.id!=='outside'&&!gameBankReady){drawEffectKey.current=null;return;}
  if(game.id==='outside'&&(!selectedCategory||outsideReadyCategory!==selectedCategory)){drawEffectKey.current=null;return;}
  const key=`${game.id}:${selectedCategory??'all'}:${language}`;
  if(drawEffectKey.current===key)return;
  drawEffectKey.current=key;
  void drawNext();
 },[drawNext,game.id,selectedCategory,language,outsideReadyCategory,gameBankReady]);
 useEffect(()=>{
  if(!timerActive){
   if(timerDeadlineMs!==null)setTimerDeadlineMs(null);
   return;
  }
  const deadline=timerDeadlineMs??createCountdownDeadline(timer,Date.now());
  if(timerDeadlineMs===null)setTimerDeadlineMs(deadline);
  let id:number|undefined;
  const syncRemaining=()=>{
   const remaining=getCountdownRemaining(deadline,Date.now());
   setTimer(current=>current===remaining?current:remaining);
   if(remaining>0){
    const untilNextSecond=(deadline-Date.now())-(remaining-1)*1000;
    id=window.setTimeout(syncRemaining,Math.max(25,untilNextSecond));
   }
  };
  const handleVisibilityChange=()=>{
   if(document.visibilityState==='visible')syncRemaining();
  };
  document.addEventListener('visibilitychange',handleVisibilityChange);
  syncRemaining();
  return ()=>{
   if(id!==undefined)window.clearTimeout(id);
   document.removeEventListener('visibilitychange',handleVisibilityChange);
  };
 },[timerActive,timerDeadlineMs]);
 useEffect(()=>{
  if(!timerActive||timer!==0||timedResultHandled.current)return;
  timedResultHandled.current=true;
  setTimerActive(false);
  if(game.id==='draw'){
   const restored=getCurrentDrawState();
   if(!restored.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const transition=finishDrawDrawing(restored.value,currentPlayer.id,Date.now());
   if(!transition.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   setDrawEngineState(transition.value);
   setPhase('draw-review');
   return;
  }
  if(game.id==='word'){
   const restored=wordEngineState
    ?{ok:true as const,value:wordEngineState}
    :restoreWordSession(players,scores,playerIndex,'playing');
   if(restored.ok){
    const transition=resolveWordTurn(restored.value,currentPlayer.id,'timeout',Date.now());
    if(transition.ok){
     const projected=getWordSessionView(transition.value);
     if(!projected.ok){
      setError(copy.result);
     }else{
      const view=projected.value;
      setWordEngineState(transition.value);
      setScores(view.teamScores);
      setScore(view.teamScores[0]+view.teamScores[1]);
     }
    }else{
     setError(copy.result);
    }
   }else{
    setError(copy.result);
   }
  }
  if(game.id==='charades'){
   const restored=charadesEngineState
    ?{ok:true as const,value:charadesEngineState}
    :restoreCharadesSession(players,charadesStreaks,score,playerIndex,'playing');
   if(restored.ok){
    const transition=resolveCharadesTurn(restored.value,currentPlayer.id,'timeout',Date.now());
    if(transition.ok){
     const projected=getCharadesSessionView(transition.value);
     if(!projected.ok){
      setError(copy.result);
     }else{
      const view=projected.value;
      setCharadesEngineState(transition.value);
      setCharadesStreaks(transition.value.streaks);
      setScore(view.score);
     }
    }else{
     setError(copy.result);
    }
   }else{
    setError(copy.result);
   }
  }
  setResult(copy.result);
  setPhase('turn-result');
 },[timer,timerActive,game.id,wordEngineState,scores,charadesEngineState,charadesStreaks,drawEngineState,score,playerIndex,players,currentPlayer.id,copy.result]);

 const timedLength=game.id==='word'?45:game.id==='draw'?DRAWING_DURATION_SECONDS:60;
 const startRound=()=>{
  setPlayerIndex(game.id==='who'?(identityIndex+1)%players.length:0);
  setPrivatePassCount(0);setIdentityQuestion('');setIdentityCurrentQuestion('');setIdentityResponse(null);setIdentityQuestionCount(0);
  if(game.id==='outside'){
   const restored=getCurrentOutsideState();
   if(!restored.ok){setError(copy.choose);setResult(copy.choose);setPhase('result');return;}
   const started=startOutsideRound(restored.value,players[0]!.id,Date.now());
   if(!started.ok){setError(copy.choose);setResult(copy.choose);setPhase('result');return;}
   setOutsideEngineState(started.value);
   setVotes([]);setVoteIndex(0);setVoteChoice(null);voteSubmissionPending.current=false;
   setPlayerIndex(started.value.currentSeatIndex);
   setPhase('handoff');
   return;
  }
  if(game.id==='draw'){
   const initialized=createDrawSession(players,lastDrawingArtist.current,()=>Math.random());
   if(!initialized.ok){
    setError(copy.choose);setResult(copy.choose);setPhase('result');return;
   }
   const artist=initialized.value.artistSeatIndex;
   lastDrawingArtist.current=artist;
   setLastDrawArtistIndex(artist);
   setDrawEngineState(initialized.value);
   setPlayerIndex(artist);
   setPhase('handoff');
   return;
  }
  if(game.id==='who'){
   const restored=getCurrentWhoState();
   if(!restored.ok){
    setError(copy.choose);setResult(copy.choose);setPhase('result');return;
   }
   const transition=startWhoRound(restored.value,players[0]!.id,Date.now());
   if(!transition.ok){
    setError(copy.choose);setResult(copy.choose);setPhase('result');return;
   }
   setWhoEngineState(transition.value);
   setIdentityIndex(transition.value.identitySeatIndex);
   setPlayerIndex(transition.value.currentSeatIndex);
   setPrivatePassCount(transition.value.completedHandoffs);
   setPhase('handoff');
   return;
  }
  if(game.id==='word'){
   const restored=wordEngineState
    ?{ok:true as const,value:wordEngineState}
    :createWordSession(players,scores);
   if(!restored.ok){
    setError(copy.choose);
    setResult(copy.choose);
    setPhase('result');
    return;
   }
   const transition=startWordRound(restored.value,players[0]!.id,Date.now());
   if(!transition.ok){
    setError(copy.choose);
    setResult(copy.choose);
    setPhase('result');
    return;
   }
   const projected=getWordSessionView(transition.value);
   if(!projected.ok){
    setError(copy.choose);
    setResult(copy.choose);
    setPhase('result');
    return;
   }
   const view=projected.value;
   setWordEngineState(transition.value);
   setScores(view.teamScores);
   setScore(view.teamScores[0]+view.teamScores[1]);
   setPlayerIndex(view.currentSeatIndex);
   setPhase('handoff');
   return;
  }
  if(game.id==='charades'){
   const initialized=createCharadesSession(players,charadesStreaks);
   if(!initialized.ok){
    setError(copy.choose);
    setResult(copy.choose);
    setPhase('result');
    return;
   }
   setCharadesEngineState(initialized.value);
   setPhase('handoff');
   return;
  }
  if(game.id==='most-likely'){
   const initialized=createMostLikelySession(players);
   if(!initialized.ok){
    setError(copy.choose);
    setResult(copy.choose);
    setPhase('result');
    return;
   }
   setMostLikelyEngineState(initialized.value);
   voteSubmissionPending.current=false;
   setVotes([]);setVoteIndex(0);setVoteChoice(null);
   setPhase('vote-handoff');
   return;
  }
  if(game.id==='word-chain'){
   const firstWord=challenge?.title[language]??'';
   const initialized=createWordChainSession(players,language,firstWord);
   if(!initialized.ok){
    setError(copy.enterWord);
    setResult(copy.enterWord);
    setPhase('result');
    return;
   }
   const projected=getWordChainSessionView(initialized.value);
   if(!projected.ok){
    setError(copy.enterWord);
    setResult(copy.enterWord);
    setPhase('result');
    return;
   }
   setWordChainEngineState(initialized.value);
   setChainWords(projected.value.words);
   setPlayerIndex(initialized.value.currentSeatIndex);
   setPhase('chain-play');
   return;
  }
  setPhase('handoff');
 };

 const continueHandoff=()=>setPhase('reveal-confirm');
 const confirmPrivateReveal=()=>setPhase('reveal');
 const revealNext=()=>{
  if(game.id==='word'||game.id==='charades'||game.id==='draw')timedResultHandled.current=false;
  if(game.id==='word'||game.id==='charades'){
   const deadline=createCountdownDeadline(timedLength,Date.now());
   setTimerDeadlineMs(deadline);setTimer(timedLength);setTimerActive(true);setPhase('timed');return;
  }
  if(game.id==='draw'){
   const restored=getCurrentDrawState();
   if(!restored.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const transition=startDrawDrawing(restored.value,currentPlayer.id,Date.now());
   if(!transition.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const projected=getDrawSessionView(transition.value);
   if(!projected.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const view=projected.value;
   setDrawEngineState(transition.value);
   setPlayerIndex(view.artistSeatIndex);
   const deadline=createCountdownDeadline(timedLength,Date.now());
   setTimerDeadlineMs(deadline);setTimer(timedLength);setTimerActive(true);setPhase('drawing');return;
  }
  if(game.id==='who'){
   const restored=getCurrentWhoState();
   if(!restored.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const transition=advanceWhoHandoff(restored.value,currentPlayer.id,Date.now());
   if(!transition.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   setWhoEngineState(transition.value);
   setIdentityIndex(transition.value.identitySeatIndex);
   setPrivatePassCount(transition.value.completedHandoffs);
   setPlayerIndex(transition.value.currentSeatIndex);
   setPhase(transition.value.phase==='question'?'who-question':'handoff');
   return;
  }
  if(game.id==='outside'){
   const restored=getCurrentOutsideState();
   if(!restored.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const transition=advanceOutsideHandoff(restored.value,currentPlayer.id,Date.now());
   if(!transition.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   setOutsideEngineState(transition.value);
   if(transition.value.phase==='private-handoff')setPlayerIndex(transition.value.currentSeatIndex);
   setPhase(transition.value.phase==='discussion'?'discussion':'handoff');
   return;
  }
  if(playerIndex<players.length-1){setPlayerIndex(index=>index+1);setPhase('handoff');return;}
  setPhase('discussion');
 };

 const startDiscussionVote=()=>{
  voteSubmissionPending.current=false;
  setVotes([]);setVoteIndex(0);setVoteChoice(null);
  if(game.id==='outside'){
   const restored=getCurrentOutsideState();
   if(!restored.ok){setError(copy.result);return;}
   const started=startOutsideVoting(restored.value,players[0]!.id,Date.now());
   if(!started.ok){setError(copy.result);return;}
   setOutsideEngineState(started.value);
   setVoteIndex(started.value.currentSeatIndex);
  }
  setPhase('vote-handoff');
 };

 const castVote=()=>{
  if(voteChoice===null||voteSubmissionPending.current)return;
  voteSubmissionPending.current=true;

  if(game.id==='most-likely'){
   const restoredState=mostLikelyEngineState
    ?{ok:true as const,value:mostLikelyEngineState}
    :restoreMostLikelySession(players,votes);
   if(!restoredState.ok){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }

   const engineState=restoredState.value;
   const voterSeat=engineState.seats[engineState.currentSeatIndex];
   const voterPlayer=voterSeat
    ?players.find(player=>player.id===voterSeat.playerId)
    :undefined;
   const targetPlayer=players[voteChoice];
   if(!voterSeat||!voterPlayer||!targetPlayer){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }

   const transition=submitMostLikelyVote(
    engineState,
    voterPlayer.id,
    targetPlayer.id,
    Date.now(),
   );
   if(!transition.ok){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }

   const nextState=transition.value;
   const projected=getMostLikelySessionView(nextState);
   if(!projected.ok){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }
   const view=projected.value;
   setMostLikelyEngineState(nextState);
   setVotes([...votes,voteChoice]);
   setVoteChoice(null);
   setVoteIndex(nextState.currentSeatIndex);
   setError('');

   if(view.phase==='voting'){
    setPhase('vote-handoff');
    return;
   }

   const winnerId=view.winnerSeatIds.length===1?view.winnerSeatIds[0]:undefined;
   const winner=winnerId?players.find(player=>player.id===winnerId):undefined;
   const points=winner?Math.max(1,view.votesForWinner):0;
   setScore(points);
   if(winner)onAward(winner.name,points,'most-likely');
   setResult(winner
    ?(language==='ar'?'الأغلب هو '+winner.name:language==='fr'?winner.name+' est le plus choisi':language==='es'?winner.name+' recibió más votos':winner.name+' got the most votes')
    :copy.tie);
   setPhase('result');
   return;
  }

  if(game.id==='outside'){
   const restored=getCurrentOutsideState();
   const voterPlayer=players[voteIndex];
   const targetPlayer=players[voteChoice];
   if(!restored.ok||!voterPlayer||!targetPlayer){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }
   const transition=submitOutsideVote(restored.value,voterPlayer.id,targetPlayer.id,Date.now());
   if(!transition.ok){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }
   const nextState=transition.value;
   const projected=getOutsideSessionView(nextState);
   if(!projected.ok){
    voteSubmissionPending.current=false;
    setError(copy.choose);
    return;
   }
   const view=projected.value;
   setOutsideEngineState(nextState);
   setVotes([...votes,voteChoice]);
   setVoteChoice(null);
   setError('');
   if(view.phase==='voting'){
    setVoteIndex(nextState.currentSeatIndex);
    setPhase('vote-handoff');
    return;
   }
   if(view.phase==='final-guess'){
    for(const playerId of nextState.voteOutcome?.correctVoterSeatIds??[]){
     const scorer=players.find(player=>player.id===playerId);
     if(scorer)onAward(scorer.name,2,'outside');
    }
    setScore(view.score);
    setResult(copy.caught);
    setPhase('guess');
    return;
   }
   if(view.voteOutcome==='escaped'){
    const outsider=players.find(player=>player.id===nextState.seats[nextState.outsiderSeatIndex]!.playerId);
    if(outsider)onAward(outsider.name,2,'outside');
   }
   setScore(view.score);
   setResult(view.voteOutcome==='tie'?copy.tie:copy.escaped);
   setPhase('result');
   return;
  }
  const next=[...votes,voteChoice];
  setVotes(next);
  setVoteChoice(null);
  if(voteIndex<players.length-1){
   setVoteIndex(index=>index+1);
   setPhase('vote-handoff');
   return;
  }

  setResult(copy.result);setPhase('result');
 };

 const submitGuess=()=>{
  if(guessSubmissionPending.current)return;
  guessSubmissionPending.current=true;
  if(game.id==='who'){
   const restored=getCurrentWhoState();
   if(!restored.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const identityPlayer=restored.value.seats[restored.value.identitySeatIndex]!;
   const transition=submitWhoGuess(restored.value,identityPlayer.playerId,guess,Date.now());
   if(!transition.ok){setError(copy.result);setResult(copy.result);setPhase('result');return;}
   const projected=getWhoSessionView(transition.value,transition.value.identitySeatIndex);
  if(!projected.ok){setError(copy.result);return;}
  const view=projected.value;
   setWhoEngineState(transition.value);
   setScore(view.score);
   setResult(view.lastGuessResult?.correct?copy.correct:copy.no);
   const scorer=players.find(player=>player.id===identityPlayer.playerId);
   if(scorer&&view.lastGuessResult?.points)onAward(scorer.name,view.lastGuessResult.points,game.id);
   setPhase('result');
   return;
  }
  if(game.id==='outside'){
   const restored=getCurrentOutsideState();
   if(!restored.ok){
    guessSubmissionPending.current=false;
    setError(copy.result);setResult(copy.result);setPhase('result');
    return;
   }
   const outsiderPlayer=players.find(player=>player.id===restored.value.seats[restored.value.outsiderSeatIndex]!.playerId);
   if(!outsiderPlayer){
    guessSubmissionPending.current=false;
    setError(copy.result);
    return;
   }
   const transition=submitOutsideGuess(restored.value,outsiderPlayer.id,guess,Date.now());
   if(!transition.ok){
    guessSubmissionPending.current=false;
    setError(copy.result);
    return;
   }
   const projected=getOutsideSessionView(transition.value);
   if(!projected.ok){
    guessSubmissionPending.current=false;
    setError(copy.result);
    return;
   }
   const view=projected.value;
   setOutsideEngineState(transition.value);
   setScore(view.score);
   setResult(view.guessResult?.correct?copy.correct:copy.no);
   if(view.guessResult?.points)onAward(outsiderPlayer.name,view.guessResult.points,'outside');
   setPhase('result');
   return;
  }
  setPhase('result');
 };
 const askIdentityQuestion=()=>{
  const question=identityQuestion.trim();
  if(!question)return;
  const restored=getCurrentWhoState();
  if(!restored.ok){setError(copy.result);return;}
  const identityPlayer=restored.value.seats[restored.value.identitySeatIndex]!;
  const transition=askWhoQuestion(restored.value,identityPlayer.playerId,question,Date.now());
  if(!transition.ok){setError(copy.result);return;}
  const projected=getWhoSessionView(transition.value,transition.value.identitySeatIndex);
  if(!projected.ok){setError(copy.result);return;}
  const view=projected.value;
  setWhoEngineState(transition.value);
  setIdentityCurrentQuestion(view.currentQuestion??question);
  setIdentityQuestion('');
  setIdentityQuestionCount(view.questionCount);
  setPhase('who-answer');
 };
 const answerIdentityQuestion=(yes:boolean)=>{
  if(identityAnswerHandledQuestion.current===identityQuestionCount)return;
  identityAnswerHandledQuestion.current=identityQuestionCount;
  const restored=getCurrentWhoState();
  if(!restored.ok){setError(copy.result);return;}
  const identityPlayer=restored.value.seats[restored.value.identitySeatIndex]!;
  const transition=answerWhoQuestion(restored.value,identityPlayer.playerId,yes,Date.now());
  if(!transition.ok){setError(copy.result);return;}
  const projected=getWhoSessionView(transition.value,transition.value.identitySeatIndex);
  if(!projected.ok){setError(copy.result);return;}
  const view=projected.value;
  setWhoEngineState(transition.value);
  setIdentityResponse(view.lastResponse);
  setIdentityQuestionCount(view.questionCount);
  setPhase('who-response');
 };
 const continueIdentityQuestions=()=>{
  const restored=getCurrentWhoState();
  if(!restored.ok){setError(copy.result);return;}
  const identityPlayer=restored.value.seats[restored.value.identitySeatIndex]!;
  const transition=continueWhoQuestions(restored.value,identityPlayer.playerId,Date.now());
  if(!transition.ok){setError(copy.result);return;}
  const projected=getWhoSessionView(transition.value,transition.value.identitySeatIndex);
  if(!projected.ok){setError(copy.result);return;}
  const view=projected.value;
  setWhoEngineState(transition.value);
  setIdentityResponse(null);
  setIdentityCurrentQuestion('');
  setIdentityQuestionCount(view.questionCount);
  setPhase(transition.value.phase==='final-guess'?'who-guess':'who-question');
 };

 const submitTimedResult=(correct:boolean)=>{
  if(timedResultHandled.current)return;
  timedResultHandled.current=true;
  setTimerActive(false);
  if(game.id==='word'){
   const restored=wordEngineState
    ?{ok:true as const,value:wordEngineState}
    :restoreWordSession(players,scores,playerIndex,'playing');
   if(!restored.ok){
    setError(copy.result);
    return;
   }
   const transition=resolveWordTurn(
    restored.value,
    currentPlayer.id,
    correct?'correct':'incorrect',
    Date.now(),
   );
   if(!transition.ok){
    setError(copy.result);
    return;
   }
   const projected=getWordSessionView(transition.value);
   if(!projected.ok){
    setError(copy.result);
    return;
   }
   const view=projected.value;
   setWordEngineState(transition.value);
   setScores(view.teamScores);
   setScore(view.teamScores[0]+view.teamScores[1]);
   const points=view.lastTurnResult?.points??0;
   if(points>0)onAward(currentPlayer.name,points,'word');
   setResult(correct?copy.correct:copy.result);
   setPhase('turn-result');
   return;
  }
  if(game.id==='charades'){
   const restored=charadesEngineState
    ?{ok:true as const,value:charadesEngineState}
    :restoreCharadesSession(players,charadesStreaks,score,playerIndex,'playing');
   if(!restored.ok){
    setError(copy.result);
    return;
   }
   const transition=resolveCharadesTurn(
    restored.value,
    currentPlayer.id,
    correct?'correct':'incorrect',
    Date.now(),
   );
   if(!transition.ok){
    setError(copy.result);
    return;
   }
   const projected=getCharadesSessionView(transition.value);
   if(!projected.ok){
    setError(copy.result);
    return;
   }
   const view=projected.value;
   setCharadesEngineState(transition.value);
   setCharadesStreaks(transition.value.streaks);
   setScore(view.score);
   const points=view.turnResult?.points??0;
   if(points>0)onAward(currentPlayer.name,points,'charades');
   setResult(correct?copy.correct:copy.result);
   setPhase('turn-result');
   return;
  }
  const points=correct?1:0;
  if(points>0){
   setScore(value=>value+points);
   onAward(currentPlayer.name,points,game.id);
  }
  setResult(correct?copy.correct:copy.result);setPhase('turn-result');
 };

 const nextTimedPlayer=async()=>{
  if(playerIndex<players.length-1){
   try{
    const drawn=await pool.draw(categoryBank);
    if(game.id==='word'){
     const restored=wordEngineState
      ?{ok:true as const,value:wordEngineState}
      :restoreWordSession(players,scores,playerIndex,'turn-result');
     if(!restored.ok)throw new Error('The saved Guess the Word state is invalid.');
     const transition=advanceWordTurn(restored.value,currentPlayer.id,Date.now());
     if(!transition.ok)throw new Error(transition.error.message);
     const projected=getWordSessionView(transition.value);
     if(!projected.ok)throw new Error(projected.error.message);
     const view=projected.value;
     setWordEngineState(transition.value);
     setScores(view.teamScores);
     setScore(view.teamScores[0]+view.teamScores[1]);
     setPlayerIndex(view.currentSeatIndex);
    }else if(game.id==='charades'){
     const restored=charadesEngineState
      ?{ok:true as const,value:charadesEngineState}
      :restoreCharadesSession(players,charadesStreaks,score,playerIndex,'turn-result');
     if(!restored.ok)throw new Error('The saved Charades state is invalid.');
     const transition=advanceCharadesTurn(restored.value,currentPlayer.id,Date.now());
     if(!transition.ok)throw new Error(transition.error.message);
     const projected=getCharadesSessionView(transition.value);
     if(!projected.ok)throw new Error(projected.error.message);
     const view=projected.value;
     setCharadesEngineState(transition.value);
     setCharadesStreaks(transition.value.streaks);
     setScore(view.score);
     setPlayerIndex(view.currentSeatIndex);
    }else{
     setPlayerIndex(value=>value+1);
    }
    setChallenge(drawn.item.value);
    setCycle(drawn.cycle);
    setRemaining(drawn.remaining);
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

  const restoredState=wordChainEngineState
   ?{ok:true as const,value:wordChainEngineState}
   :restoreWordChainSession(players,language,chainWords);
  if(!restoredState.ok){
   setError(copy.enterWord);
   return;
  }

  const engineState=restoredState.value;
  if(!wordChainEngineState)setWordChainEngineState(engineState);

  const activeSeat=engineState.seats[engineState.currentSeatIndex];
  const activePlayer=activeSeat
   ?players.find(player=>player.id===activeSeat.playerId)
   :undefined;
  if(!activeSeat||!activePlayer){
   setError(copy.enterWord);
   return;
  }

  const submissionKey=roundNumber+':'+engineState.words.length+':'+activeSeat.id;
  if(chainSubmissionKey.current===submissionKey)return;

  const transition=submitWordChainSession(engineState,activePlayer.id,value,Date.now());
  if(!transition.ok){
   const validation=getWordChainRetryableValidation(transition.error);
   setError(validation==='empty'?copy.enterWord:validation==='letters-only'?copy.lettersOnly:validation==='multiple-words'?copy.oneWordOnly:copy.enterWord);
   return;
  }

  chainSubmissionKey.current=submissionKey;
  const nextState=transition.value;
  const projected=getWordChainSessionView(nextState);
  if(!projected.ok){
   setError(copy.enterWord);
   return;
  }
  const view=projected.value;
  setWordChainEngineState(nextState);
  setChainWords(view.words);
  setPlayerIndex(nextState.currentSeatIndex);

  if(view.phase==='ended'){
   setResult(view.endReason==='duplicate'
    ?(language==='ar'?'تكررت الكلمة عند '+activePlayer.name:language==='fr'?'Mot répété par '+activePlayer.name:language==='es'?'Palabra repetida por '+activePlayer.name:activePlayer.name+' repeated a word')
    :(language==='ar'?'انتهت السلسلة عند '+activePlayer.name:language==='fr'?'La chaîne s’arrête avec '+activePlayer.name:language==='es'?'La cadena termina con '+activePlayer.name:'The chain ends with '+activePlayer.name));
   setPhase('chain-result');
   return;
  }

  setAnswer('');
  setError('');
  onAward(activePlayer.name,1,'word-chain');
 };

 const finishDrawing=()=>{
  const restored=getCurrentDrawState();
  if(!restored.ok){setError(copy.result);return;}
  const transition=finishDrawDrawing(restored.value,currentPlayer.id,Date.now());
  if(!transition.ok){setError(copy.result);return;}
  setDrawEngineState(transition.value);
  setTimerActive(false);
  setPhase('draw-review');
 };
 const completeDrawing=(guessed:boolean)=>{
  if(drawingResultHandled.current)return;
  drawingResultHandled.current=true;
  const restored=getCurrentDrawState();
  if(!restored.ok){drawingResultHandled.current=false;setError(copy.result);return;}
  const artistSeat=restored.value.seats[restored.value.artistSeatIndex]!;
  const artist=players.find(player=>player.id===artistSeat.playerId);
  const transition=resolveDrawResult(restored.value,artistSeat.playerId,guessed,Date.now());
  if(!transition.ok){drawingResultHandled.current=false;setError(copy.result);return;}
  const projected=getDrawSessionView(transition.value,transition.value.artistSeatIndex);
  if(!projected.ok){drawingResultHandled.current=false;setError(copy.result);return;}
  const view=projected.value;
  setDrawEngineState(transition.value);
  setScore(view.score);
  if(guessed&&artist&&view.lastResult?.points)onAward(artist.name,view.lastResult.points,'draw');
  setResult(guessed?copy.correct:copy.no);
  setPhase('result');
 };
 const title=challenge?.title[language]??game.name[language];
 const outsiderText=language==='ar'?'أنت برا السالفة':language==='fr'?'Tu es l’intrus':language==='es'?'Eres el infiltrado':'You are the outsider';
 
 return (
  <section className="session-screen" style={{ '--game-accent': game.accent } as CSSProperties}>
    <FableTopBar backLabel={copy.backGames} onBack={onExit} meta={String(cycle).padStart(2,'0')} />
    <GameHero
      gameId={game.id}
      accent={game.accent}
      eyebrow={game.id==='outside'&&selectedCategory?(selectedCategory==='all'?copy.allCategories:(features.outside!.categories.find(item=>item.id===selectedCategory)?.title[language]??game.name[language])):(language==='ar'?'من ألعاب FABLE':language==='fr'?'JEU FABLE':language==='es'?'JUEGO FABLE':'FABLE ORIGINAL')}
      title={game.name[language]}
      variant="session"
    />
    <GameRulesPanel gameId={game.id} language={language}/>

   {phase==='category-select'&&<div className="session-card category-select-card">
    <span className="eyebrow">{copy.category} · 9</span><h2>{copy.chooseCategory}</h2>
    <p>{game.description[language]}</p>
    <div className="outside-category-grid">{features.outside!.categories.map(category=>(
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

   {phase==='reveal-confirm'&&<div className="session-card private-confirm-card">
    <span className="session-emblem">✦</span>
    <span className="eyebrow">{game.name[language]} · {currentPlayer.name}</span>
    <h2>{currentPlayer.name}</h2>
    <p>{copy.revealConfirmDescription}</p>
    <button type="button" className="primary-button" onClick={confirmPrivateReveal}>{copy.revealConfirmAction}</button>
   </div>}

   {phase==='reveal'&&<div className="session-card private-card">
    <span className="eyebrow">{game.id==='outside'?copy.topic:game.id==='who'?copy.guess:game.name[language]}</span>
    <h2>{currentPlayer.name}</h2>
    <div className="private-content">
     {game.id==='outside'?(outsideSessionView?.isOutsider===true?outsiderText:outsideSessionView?.privateWord??'???'):
      game.id==='who'?(whoSessionView?.privateIdentity??'???'):
            game.id==='word'||game.id==='charades'||game.id==='draw'?title:title}
    </div>
    <p>{copy.private}</p>
    <small className="private-card-auto-hide">{copy.privateCardAutoHideHint}</small>
    <button className="primary-button" onClick={revealNext}>{game.id==='who'?(whoSessionView?.completedHandoffs===players.length-2?copy.continue:copy.next):(playerIndex===players.length-1?copy.continue:copy.next)} <span>↗</span></button>
   </div>}

   {phase==='discussion'&&<div className="session-card">
    <span className="eyebrow">{copy.topic}</span><h2>{copy.topic}</h2><p>{copy.noRepeat}</p>
    <button className="primary-button" onClick={startDiscussionVote}>{copy.vote} <span>↗</span></button>
   </div>}

   {phase==='who-question'&&<div className="session-card">
    <span className="eyebrow">{copy.guess} · {(whoSessionView?.questionCount??identityQuestionCount)+1}/5</span><h2>{players[identityIndex]?.name}</h2><p>{copy.askQuestion}</p>
    <input className="session-input" value={identityQuestion} onChange={event=>setIdentityQuestion(event.target.value)} placeholder={copy.askQuestion}/>
    <button className="primary-button" disabled={!identityQuestion.trim()} onClick={askIdentityQuestion}>{copy.submit} <span>↗</span></button>
   </div>}
   {phase==='who-answer'&&<div className="session-card">
    <span className="eyebrow">{copy.groupAnswer}</span><h2>{whoSessionView?.currentQuestion??identityCurrentQuestion}</h2><p>{copy.groupAnswer}</p>
    <div className="button-row"><button className="secondary-button" onClick={()=>answerIdentityQuestion(false)}>{copy.no}</button><button className="primary-button" onClick={()=>answerIdentityQuestion(true)}>{copy.yes}</button></div>
   </div>}
   {phase==='who-response'&&<div className="session-card">
    <span className="eyebrow">{copy.answer} · {whoSessionView?.questionCount??identityQuestionCount}/5</span><h2>{whoSessionView?.currentQuestion??identityCurrentQuestion}</h2>
    <div className="private-content">{(whoSessionView?.lastResponse??identityResponse)?copy.yes:copy.no}</div>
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
     <button key={person.id} className={voteChoice===index?'choice selected':'choice'} disabled={game.id==='outside'&&voteIndex===index} onClick={()=>setVoteChoice(index)}>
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
    {features.DrawingBoard ? <features.DrawingBoard language={language} onSnapshot={setDrawingData}/> : null}
    <button className="primary-button" onClick={finishDrawing}>{copy.finish} <span>↗</span></button>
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