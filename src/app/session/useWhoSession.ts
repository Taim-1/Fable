import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Language, Player } from '@/domain/types';
import type { EngineResult } from '@/core/game-engine';
import { useSessionState } from '@/app/session/useSessionState';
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
import type { WhoState, WhoView } from '@/games/who/engine';

interface UseWhoSessionOptions {
  readonly sessionId?: string;
  readonly players: readonly Pick<Player, 'id' | 'name'>[];
  readonly identity: string;
  readonly language: Language;
  readonly legacyPlayerIndex: number;
  readonly legacyPhase: string;
  readonly legacyScore: number;
  readonly legacyGuess: string;
  readonly onScore: (score: number) => void;
  readonly onPlayerIndex: (index: number) => void;
  readonly onAward: (playerName: string, points: number, gameId: 'who') => void;
  readonly randomSource?: () => number;
}

export function useWhoSession({
  sessionId,
  players,
  identity,
  language,
  legacyPlayerIndex,
  legacyPhase,
  legacyScore,
  legacyGuess,
  onScore,
  onPlayerIndex,
  onAward,
  randomSource = Math.random,
}: UseWhoSessionOptions) {
  const [identityIndex, setIdentityIndex] = useSessionState(sessionId,'standard.identity-index',0);
  const [privatePassCount, setPrivatePassCount] = useSessionState(sessionId,'standard.private-pass-count',0);
  const [engineState, setEngineState] = useSessionState<WhoState|null>(sessionId,'standard.who-engine-state',null);
  const [question, setQuestion] = useSessionState(sessionId,'standard.identity-question','');
  const [currentQuestion, setCurrentQuestion] = useSessionState(sessionId,'standard.identity-current-question','');
  const [response, setResponse] = useSessionState<boolean|null>(sessionId,'standard.identity-response',null);
  const [questionCount, setQuestionCount] = useSessionState(sessionId,'standard.identity-question-count',0);

  const lastIdentityIndex=useRef<number|null>(identityIndex);
  const answerHandledQuestion=useRef<number|null>(null);
  const legacyRestoreAttempted=useRef(false);

  const getCurrentState=useCallback(():EngineResult<WhoState>=>{
    if(engineState)return {ok:true,value:engineState};
    if(!identity.trim())return {ok:false,error:{code:'invalid-state',message:'The Who Am I? identity card is unavailable.'}};
    return restoreWhoSession(players,identity,language,{
      identitySeatIndex:identityIndex,
      currentSeatIndex:legacyPlayerIndex,
      privatePassCount,
      questionCount,
      phase:legacyPhase,
      currentQuestion,
      response,
      score:legacyScore,
      guess:legacyGuess,
    });
  },[engineState,identity,players,language,identityIndex,legacyPlayerIndex,privatePassCount,questionCount,legacyPhase,currentQuestion,response,legacyScore,legacyGuess]);

  useEffect(()=>{
    if(engineState||!identity.trim()||legacyRestoreAttempted.current)return;
    const restored=getCurrentState();
    if(!restored.ok)return;
    legacyRestoreAttempted.current=true;
    lastIdentityIndex.current=restored.value.identitySeatIndex;
    setIdentityIndex(restored.value.identitySeatIndex);
    setEngineState(restored.value);
    if(restored.value.phase==='private-handoff')onPlayerIndex(restored.value.currentSeatIndex);
    else if(restored.value.phase!=='ready')onPlayerIndex(restored.value.identitySeatIndex);
  },[engineState,identity,getCurrentState,setIdentityIndex,setEngineState,onPlayerIndex]);

  const view=useMemo<WhoView|null>(()=>{
    const current=engineState?{ok:true as const,value:engineState}:getCurrentState();
    if(!current.ok)return null;
    const activeIndex=current.value.phase==='private-handoff'?current.value.currentSeatIndex:current.value.identitySeatIndex;
    const projected=getWhoSessionView(current.value,activeIndex);
    return projected.ok?projected.value:null;
  },[engineState,getCurrentState]);

  const createRound=useCallback((nextIdentity:string):EngineResult<WhoState>=>{
    const created=createWhoSession(players,nextIdentity,language,lastIdentityIndex.current,randomSource);
    if(!created.ok)return created;
    legacyRestoreAttempted.current=true;
    lastIdentityIndex.current=created.value.identitySeatIndex;
    setIdentityIndex(created.value.identitySeatIndex);
    setPrivatePassCount(0);
    setQuestion('');
    setCurrentQuestion('');
    setResponse(null);
    setQuestionCount(0);
    answerHandledQuestion.current=null;
    setEngineState(created.value);
    return created;
  },[players,language,randomSource,setIdentityIndex,setPrivatePassCount,setQuestion,setCurrentQuestion,setResponse,setQuestionCount,setEngineState]);

  const startRound=useCallback((starterPlayerId:string):EngineResult<WhoState>=>{
    const current=getCurrentState();
    if(!current.ok)return current;
    const started=startWhoRound(current.value,starterPlayerId,Date.now());
    if(!started.ok)return started;
    setEngineState(started.value);
    setIdentityIndex(started.value.identitySeatIndex);
    setPrivatePassCount(started.value.completedHandoffs);
    onPlayerIndex(started.value.currentSeatIndex);
    return started;
  },[getCurrentState,setEngineState,setIdentityIndex,setPrivatePassCount,onPlayerIndex]);

  const advanceHandoff=useCallback((playerId:string):EngineResult<WhoState>=>{
    const current=getCurrentState();
    if(!current.ok)return current;
    const advanced=advanceWhoHandoff(current.value,playerId,Date.now());
    if(!advanced.ok)return advanced;
    setEngineState(advanced.value);
    setPrivatePassCount(advanced.value.completedHandoffs);
    setIdentityIndex(advanced.value.identitySeatIndex);
    onPlayerIndex(advanced.value.currentSeatIndex);
    return advanced;
  },[getCurrentState,setEngineState,setPrivatePassCount,setIdentityIndex,onPlayerIndex]);

  const askQuestion=useCallback((value:string):EngineResult<WhoView>=>{
    const current=getCurrentState();
    if(!current.ok)return current;
    const subject=current.value.seats[current.value.identitySeatIndex];
    if(!subject)return {ok:false,error:{code:'invalid-state',message:'The Who Am I? subject seat is unavailable.'}};
    const asked=askWhoQuestion(current.value,subject.playerId,value,Date.now());
    if(!asked.ok)return asked;
    const projected=getWhoSessionView(asked.value,asked.value.identitySeatIndex);
    if(!projected.ok)return projected;
    setEngineState(asked.value);
    setCurrentQuestion(projected.value.currentQuestion??value.trim());
    setQuestion('');
    setQuestionCount(projected.value.questionCount);
    return projected;
  },[getCurrentState,setEngineState,setCurrentQuestion,setQuestion,setQuestionCount]);

  const answerQuestion=useCallback((yes:boolean):EngineResult<WhoView>=>{
    const current=getCurrentState();
    if(!current.ok)return current;
    if(answerHandledQuestion.current===current.value.questionCount)return {ok:false,error:{code:'conflict',message:'This Who Am I? question has already been answered.'}};
    answerHandledQuestion.current=current.value.questionCount;
    const subject=current.value.seats[current.value.identitySeatIndex];
    if(!subject)return {ok:false,error:{code:'invalid-state',message:'The Who Am I? subject seat is unavailable.'}};
    const answered=answerWhoQuestion(current.value,subject.playerId,yes,Date.now());
    if(!answered.ok)return answered;
    const projected=getWhoSessionView(answered.value,answered.value.identitySeatIndex);
    if(!projected.ok)return projected;
    setEngineState(answered.value);
    setResponse(projected.value.lastResponse);
    setQuestionCount(projected.value.questionCount);
    return projected;
  },[getCurrentState,setEngineState,setResponse,setQuestionCount]);

  const continueQuestions=useCallback(():EngineResult<WhoView>=>{
    const current=getCurrentState();
    if(!current.ok)return current;
    const subject=current.value.seats[current.value.identitySeatIndex];
    if(!subject)return {ok:false,error:{code:'invalid-state',message:'The Who Am I? subject seat is unavailable.'}};
    const continued=continueWhoQuestions(current.value,subject.playerId,Date.now());
    if(!continued.ok)return continued;
    const projected=getWhoSessionView(continued.value,continued.value.identitySeatIndex);
    if(!projected.ok)return projected;
    setEngineState(continued.value);
    setResponse(null);
    setCurrentQuestion('');
    setQuestionCount(projected.value.questionCount);
    return projected;
  },[getCurrentState,setEngineState,setResponse,setCurrentQuestion,setQuestionCount]);

  const submitGuess=useCallback((guess:string):EngineResult<WhoView>=>{
    const current=getCurrentState();
    if(!current.ok)return current;
    const subject=current.value.seats[current.value.identitySeatIndex];
    if(!subject)return {ok:false,error:{code:'invalid-state',message:'The Who Am I? subject seat is unavailable.'}};
    const submitted=submitWhoGuess(current.value,subject.playerId,guess,Date.now());
    if(!submitted.ok)return submitted;
    const projected=getWhoSessionView(submitted.value,submitted.value.identitySeatIndex);
    if(!projected.ok)return projected;
    setEngineState(submitted.value);
    onScore(projected.value.score);
    if(projected.value.lastGuessResult?.points){
      const player=players.find(item=>item.id===subject.playerId);
      if(player)onAward(player.name,projected.value.lastGuessResult.points,'who');
    }
    return projected;
  },[getCurrentState,players,setEngineState,onScore,onAward]);

  return {identityIndex,question,setQuestion,currentQuestion,response,questionCount,view,createRound,startRound,advanceHandoff,askQuestion,answerQuestion,continueQuestions,submitGuess};
}
