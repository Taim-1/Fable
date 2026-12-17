import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { useWhoSession } from '@/app/session/useWhoSession';

afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();});

const players=[
  {id:'p1',name:'A'},
  {id:'p2',name:'B'},
  {id:'p3',name:'C'},
] as const;

function Harness({sessionId='who-hook-test',initialPhase='intro',initialPlayerIndex=0,onAward=vi.fn()}:{
  readonly sessionId?:string;
  readonly initialPhase?:string;
  readonly initialPlayerIndex?:number;
  readonly onAward?:(playerName:string,points:number,gameId:'who')=>void;
}):JSX.Element{
  const [phase,setPhase]=useState(initialPhase);
  const [playerIndex,setPlayerIndex]=useState(initialPlayerIndex);
  const [score,setScore]=useState(0);
  const [guess,setGuess]=useState('');
  const [error,setError]=useState('');
  const session=useWhoSession({
    sessionId,players,identity:'planet',language:'en',
    legacyPlayerIndex:playerIndex,legacyPhase:phase,legacyScore:score,legacyGuess:guess,
    onScore:setScore,onPlayerIndex:setPlayerIndex,onAward,randomSource:()=>0,
  });
  return <div>
    <output data-testid="phase">{phase}</output>
    <output data-testid="identity-index">{session.identityIndex}</output>
    <output data-testid="player-index">{playerIndex}</output>
    <output data-testid="question-count">{session.questionCount}</output>
    <output data-testid="question">{session.currentQuestion}</output>
    <output data-testid="response">{String(session.response)}</output>
    <output data-testid="private-identity">{session.view?.privateIdentity??'hidden'}</output>
    <output data-testid="score">{score}</output>
    <output data-testid="error">{error}</output>
    <input aria-label="Question" value={session.question} onChange={event=>session.setQuestion(event.target.value)}/>
    <input aria-label="Guess" value={guess} onChange={event=>setGuess(event.target.value)}/>
    <button type="button" onClick={()=>{const r=session.createRound('planet');if(r.ok)setPhase('intro');else setError(r.error.message);}}>Create round</button>
    <button type="button" onClick={()=>{const r=session.startRound('p1');if(r.ok)setPhase('handoff');else setError(r.error.message);}}>Start</button>
    <button type="button" onClick={()=>{const r=session.advanceHandoff(players[playerIndex]!.id);if(r.ok)setPhase(r.value.phase);else setError(r.error.message);}}>Pass phone</button>
    <button type="button" onClick={()=>{const r=session.askQuestion(session.question);if(r.ok)setPhase('who-answer');else setError(r.error.message);}}>Ask</button>
    <button type="button" onClick={()=>{const r=session.answerQuestion(true);if(r.ok)setPhase('who-response');else setError(r.error.message);}}>Yes</button>
    <button type="button" onClick={()=>{const r=session.continueQuestions();if(r.ok)setPhase(r.value.phase);else setError(r.error.message);}}>Continue</button>
    <button type="button" onClick={()=>{const r=session.submitGuess(guess);if(r.ok)setPhase('result');else setError(r.error.message);}}>Submit guess</button>
  </div>;
}

describe('useWhoSession',()=>{
  it('creates a non-repeating identity, reveals it only on private handoffs, then returns to the subject',()=>{
    vi.spyOn(Math,'random').mockReturnValue(0);
    render(<Harness sessionId="who-no-repeat"/>);
    fireEvent.click(screen.getByRole('button',{name:'Create round'}));
    expect(screen.getByTestId('identity-index').textContent).toBe('0');
    fireEvent.click(screen.getByRole('button',{name:'Start'}));
    expect(screen.getByTestId('player-index').textContent).toBe('1');
    expect(screen.getByTestId('private-identity').textContent).toBe('planet');
    fireEvent.click(screen.getByRole('button',{name:'Pass phone'}));
    expect(screen.getByTestId('player-index').textContent).toBe('2');
    expect(screen.getByTestId('private-identity').textContent).toBe('planet');
    fireEvent.click(screen.getByRole('button',{name:'Pass phone'}));
    expect(screen.getByTestId('phase').textContent).toBe('question');
    expect(screen.getByTestId('player-index').textContent).toBe('0');
    expect(screen.getByTestId('private-identity').textContent).toBe('hidden');
  });

  it('completes five questions and applies the correct final-guess award once',()=>{
    const onAward=vi.fn();
    render(<Harness onAward={onAward}/>);
    fireEvent.click(screen.getByRole('button',{name:'Create round'}));
    fireEvent.click(screen.getByRole('button',{name:'Start'}));
    fireEvent.click(screen.getByRole('button',{name:'Pass phone'}));
    fireEvent.click(screen.getByRole('button',{name:'Pass phone'}));
    for(let i=0;i<5;i++){
      fireEvent.change(screen.getByRole('textbox',{name:'Question'}),{target:{value:'Is it something familiar?'}});
      fireEvent.click(screen.getByRole('button',{name:'Ask'}));
      fireEvent.click(screen.getByRole('button',{name:'Yes'}));
      fireEvent.click(screen.getByRole('button',{name:'Continue'}));
    }
    expect(screen.getByTestId('phase').textContent).toBe('final-guess');
    expect(screen.getByTestId('question-count').textContent).toBe('5');
    fireEvent.change(screen.getByRole('textbox',{name:'Guess'}),{target:{value:'planet'}});
    fireEvent.click(screen.getByRole('button',{name:'Submit guess'}));
    expect(screen.getByTestId('phase').textContent).toBe('result');
    expect(screen.getByTestId('score').textContent).toBe('3');
    expect(onAward).toHaveBeenCalledWith('A',3,'who');
  });

  it('restores a legacy final-guess checkpoint and does not award an incorrect guess',()=>{
    const sessionId='who-legacy-flow';
    const prefix='fable.v1.session-state.'+sessionId+'.';
    const save=(key:string,value:unknown)=>localStorage.setItem(prefix+key,JSON.stringify({schema:1,value}));
    save('standard.identity-index',0);
    save('standard.player-index',0);
    save('standard.private-pass-count',2);
    save('standard.identity-question-count',5);
    save('standard.phase','who-guess');
    const onAward=vi.fn();
    render(<Harness sessionId={sessionId} initialPhase="who-guess"/>);
    expect(screen.getByTestId('player-index').textContent).toBe('0');
    fireEvent.change(screen.getByRole('textbox',{name:'Guess'}),{target:{value:'not-the-planet'}});
    fireEvent.click(screen.getByRole('button',{name:'Submit guess'}));
    expect(screen.getByTestId('phase').textContent).toBe('result');
    expect(screen.getByTestId('score').textContent).toBe('0');
    expect(onAward).not.toHaveBeenCalled();
    expect(localStorage.getItem(prefix+'standard.who-engine-state')).not.toBeNull();
  });
});
