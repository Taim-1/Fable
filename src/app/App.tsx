import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import type { GameDefinition, GameId, OrientationMode, Player, Preferences } from '@/domain/types';
import { GAMES } from '@/domain/catalog';
import { FABLE_THEME } from '@/domain/themes';
import { messages } from '@/i18n/messages';
import { screenCopy } from '@/i18n/screen-copy';
import { flushNativeStorageWrites, hydrateNativeStorage, readStorage, removeStorage, writeStorage } from '@/core/storage';
import { clearSessionState } from '@/app/session/useSessionState';
import { awardTournamentPoints, EMPTY_TOURNAMENT, normalizeTournament, playerScoreKey, rankTournament, registerTournamentPlayers, type TournamentState } from '@/core/tournament';
import { normalizePreferences } from '@/core/preferences';
import { resolveScreenOrientation } from '@/core/orientation';
import { normalizePlayerNames, movePlayerInRoster } from '@/core/player-roster';
import { resolveNativeBackAction } from '@/core/navigation';
import { pickSurpriseGame } from '@/core/game-discovery';
import { playUiSound, resolveUiSoundCue, resolveHapticCue, startThemeAmbience, stopThemeAmbience } from '@/core/sound';
import { triggerHaptic } from '@/core/haptics';
import { setKeepAwake } from '@/core/keep-awake';
import { detectDeviceProfile, resolvePerformanceProfile } from '@/core/device-profile';
import { markAppReady, startPerformanceDiagnostics } from '@/core/performance-metrics';
import { HomeScreen } from '@/app/screens/HomeScreen';
import { SetupScreen } from '@/app/screens/SetupScreen';
import { SettingsScreen } from '@/app/screens/SettingsScreen';
import { SessionLoadBoundary } from '@/app/components/SessionLoadBoundary';

const LazyGameSession = lazy(() => import('@/app/session/GameSession').then(module => ({ default: module.GameSession })));

type Page='home'|'settings';
interface Session {readonly sessionId:string;readonly game:GameDefinition;readonly players:readonly Player[];readonly landscapeForDraw:boolean}
interface SavedSession {readonly schema:1;readonly sessionId:string;readonly gameId:GameId;readonly players:readonly Player[];readonly landscapeForDraw:boolean}
function parseSavedSession(value:unknown):Session|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const raw=value as Partial<SavedSession>;
 const game=GAMES.find(item=>item.id===raw.gameId);
 if(raw.schema!==1||typeof raw.sessionId!=='string'||!raw.sessionId.trim()||!game||!Array.isArray(raw.players))return null;
 const players=raw.players.filter((player):player is Player=>!!player&&typeof player==='object'&&typeof (player as Player).id==='string'&&typeof (player as Player).name==='string').map(player=>({id:player.id,name:player.name}));
 if(players.length<game.minPlayers||players.length>game.maxPlayers||players.some(player=>!player.name.trim())||new Set(players.map(player=>player.id)).size!==players.length)return null;
 return {sessionId:raw.sessionId,game,players,landscapeForDraw:raw.landscapeForDraw===true};
}
function serializeSession(session:Session):SavedSession {
 return {schema:1,sessionId:session.sessionId,gameId:session.game.id,players:session.players,landscapeForDraw:session.landscapeForDraw};
}
function createSessionId():string {
 return 'fable-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
}
function loadSavedSession():Session|null {
 const raw=readStorage<unknown>('active-session',null);
 const restored=parseSavedSession(raw);
 if(raw!==null&&!restored)removeStorage('active-session');
 return restored;
}
const defaultPreferences:Preferences={language:'ar',orientation:'portrait',performanceMode:'automatic',sound:true,haptics:true,masterVolume:.8,musicVolume:.24,effectsVolume:.72,reducedMotion:false};
const makePlayer=(index:number,name=''):Player=>({id:`player-${index}-${Math.random().toString(36).slice(2,8)}`,name});
function loadSavedPlayerNames():string[] {
 const stored=readStorage<unknown>('player-names',null);
 if(stored!==null)return normalizePlayerNames(stored);
 const legacy=readStorage<unknown>('tournament',null);
 const legacyRoster=legacy&&typeof legacy==='object'&&!Array.isArray(legacy)?(legacy as {roster?:unknown}).roster:null;
 return normalizePlayerNames(legacyRoster);
}

/** Serialize native orientation requests so rapid preference changes cannot finish out of order. */
let orientationQueue:Promise<void>=Promise.resolve();
function scheduleOrientation(mode:OrientationMode):Promise<void> {
 orientationQueue=orientationQueue.catch(()=>undefined).then(async()=>{
  if(mode==='auto')await ScreenOrientation.unlock();
  else await ScreenOrientation.lock({orientation:mode});
 });
 return orientationQueue;
}

export function App():JSX.Element {
 const [preferences,setPreferences]=useState<Preferences>(()=>normalizePreferences(readStorage<unknown>('preferences',defaultPreferences),defaultPreferences));
 const [page,setPage]=useState<Page>('home');
 const [selected,setSelected]=useState<GameDefinition|null>(null);
 const [players,setPlayers]=useState<Player[]>([]);
 const [invalid,setInvalid]=useState(false);
 const [session,setSession]=useState<Session|null>(loadSavedSession);
 const [resumeConfirmed,setResumeConfirmed]=useState(()=>loadSavedSession()===null);
 const [exitConfirmation,setExitConfirmation]=useState(false);
 const [savedNames,setSavedNames]=useState<string[]>(loadSavedPlayerNames);
 const [tournament,setTournament]=useState<TournamentState>(()=>loadSavedSession()?normalizeTournament(readStorage<unknown>('tournament',EMPTY_TOURNAMENT)):EMPTY_TOURNAMENT);
 const [storageReady,setStorageReady]=useState(false);
 const lastSurpriseGameId=useRef<string|null>(null);
 const theme=FABLE_THEME;
 const activeOrientation=resolveScreenOrientation(preferences.orientation,session?.game.id??null,session?.landscapeForDraw??false);
 const copy=messages[preferences.language];

 useEffect(()=>{
  markAppReady();
  return startPerformanceDiagnostics();
 },[]);

 useEffect(()=>{
  const profile=resolvePerformanceProfile(preferences.performanceMode,detectDeviceProfile());
  // The largest existing glass blur is 26px; profile.blur is the maximum target radius.
  document.documentElement.style.setProperty('--app-blur-scale',String(profile.blur/26));
 },[preferences.performanceMode]);

 useEffect(()=>{
  let active=true;
  void hydrateNativeStorage(['preferences','player-names','tournament','active-session']).then(values=>{
   if(!active)return;
   setPreferences(normalizePreferences(values.preferences??readStorage<unknown>('preferences',defaultPreferences),defaultPreferences));
   setSavedNames(normalizePlayerNames(values['player-names']??loadSavedPlayerNames()));
   const restoredSession=parseSavedSession(values['active-session']??readStorage<unknown>('active-session',null));
   setSession(restoredSession);
   setResumeConfirmed(restoredSession===null);
   setTournament(restoredSession?normalizeTournament(values.tournament??readStorage<unknown>('tournament',EMPTY_TOURNAMENT)):EMPTY_TOURNAMENT);
   if(!restoredSession)removeStorage('active-session');
   setStorageReady(true);
  }).catch(()=>{if(active)setStorageReady(true);});
  return ()=>{active=false;};
 },[]);

 useEffect(()=>{
  document.documentElement.lang=preferences.language;
  document.documentElement.dir=preferences.language==='ar'?'rtl':'ltr';
  document.documentElement.style.colorScheme='dark';
  document.documentElement.dataset.orientation=activeOrientation;
  document.documentElement.style.setProperty('--app-bg',theme.background);
  document.documentElement.style.setProperty('--app-surface',theme.surface);
  document.documentElement.style.setProperty('--app-accent',theme.accent);
  document.documentElement.style.setProperty('--app-coral',theme.accent2);
  document.documentElement.style.setProperty('--app-glow',theme.glow);
  document.documentElement.style.setProperty('--app-panel',theme.panel);
  document.documentElement.style.setProperty('--app-line',theme.line);
  document.documentElement.style.setProperty('--app-text',theme.text);
  document.documentElement.style.setProperty('--app-muted',theme.muted);
  document.documentElement.style.setProperty('--app-atmosphere',theme.atmosphere);
  document.documentElement.style.setProperty('--app-particle',theme.particle);
  document.documentElement.dataset.performance=preferences.performanceMode;
  if(storageReady)writeStorage('preferences',preferences);
 },[preferences,theme,activeOrientation,storageReady]);

 useEffect(()=>{if(storageReady)writeStorage('player-names',savedNames);},[savedNames,storageReady]);
 useEffect(()=>{if(storageReady)writeStorage('tournament',tournament);},[tournament,storageReady]);
 useEffect(()=>{
  if(!storageReady)return;
  if(session)writeStorage('active-session',serializeSession(session));
  else removeStorage('active-session');
 },[session,storageReady]);

 useEffect(()=>{
  if(Capacitor.isNativePlatform()){
   void scheduleOrientation(activeOrientation).catch(()=>undefined);
   return;
  }
  const orientation=window.screen?.orientation as unknown as {
   lock?: (mode:OrientationMode)=>Promise<void>;
   unlock?: ()=>void;
  }|undefined;
  if(!orientation)return;
  if(activeOrientation==='auto'){
   orientation.unlock?.();
   return;
  }
  if(orientation.lock)void orientation.lock(activeOrientation).catch(()=>undefined);
 },[activeOrientation]);

 useEffect(()=>{
  void setKeepAwake(session!==null);
  return ()=>{void setKeepAwake(false);};
 },[session?.sessionId]);

 useEffect(()=>{
  let active=true;
  let listener:{remove:()=>Promise<void>}|null=null;
  const flush=()=>{void flushNativeStorageWrites();};
  const onVisibilityChange=()=>{if(document.visibilityState==='hidden')flush();};
  document.addEventListener('visibilitychange',onVisibilityChange);
  if(Capacitor.isNativePlatform()){
   void CapacitorApp.addListener('appStateChange',({isActive})=>{
    if(!isActive)flush();
   }).then(handle=>{if(active)listener=handle;else void handle.remove();}).catch(()=>undefined);
  }
  return ()=>{
   active=false;
   document.removeEventListener('visibilitychange',onVisibilityChange);
   if(listener)void listener.remove();
  };
 },[]);

 useEffect(()=>{
  if(!preferences.sound||preferences.musicVolume<=0)stopThemeAmbience();
 },[preferences.sound,preferences.musicVolume]);
 const awardPoints=(playerName:string,points:number,gameId:GameDefinition['id'])=>setTournament(current=>awardTournamentPoints(current,playerName,gameId,points));
 const resetTournament=():boolean=>{
  const confirmed=window.confirm(screenCopy[preferences.language].resetScoresConfirm);
  if(!confirmed)return false;
  setTournament(EMPTY_TOURNAMENT);
  return true;
 };
 const updatePreferences=(patch:Partial<Preferences>)=>setPreferences(current=>({...current,...patch}));
 const chooseGame=(game:GameDefinition)=>{
  // Warm the session chunk while players enter their names, before the first round begins.
  void import('@/app/session/GameSession').then(module=>module.preloadGameSession(game.id)).catch(()=>undefined);
  const returningPlayers=savedNames.slice(0,game.maxPlayers);
  const playerCount=Math.max(game.minPlayers,returningPlayers.length);
  setSelected(game);setPlayers(Array.from({length:playerCount},(_,index)=>makePlayer(index,returningPlayers[index]??'')));
  setInvalid(false);
 };
 const launchSurpriseGame=()=>{
  const game=pickSurpriseGame(GAMES,lastSurpriseGameId.current);
  if(!game)return;
  lastSurpriseGameId.current=game.id;
  chooseGame(game);
 };
 const updatePlayer=(id:string,name:string)=>{
  const previous=players.find(player=>player.id===id);
  setPlayers(current=>current.map(player=>player.id===id?{...player,name}:player));
  const previousKey=previous?playerScoreKey(previous.name):'';
  const retained=savedNames.filter(saved=>!previousKey||playerScoreKey(saved)!==previousKey);
  const nextNames=normalizePlayerNames([...retained,name]);
  setSavedNames(nextNames);writeStorage('player-names',nextNames);
 };
 const addPlayer=()=>{
  if(!selected)return;
  setPlayers(current=>current.length>=selected.maxPlayers?current:[...current,makePlayer(current.length)]);
 };
 const removePlayer=(id:string)=>{
  if(!selected)return;
  const removed=players.find(player=>player.id===id);
  setPlayers(current=>current.length<=selected.minPlayers?current:current.filter(player=>player.id!==id));
  if(removed?.name.trim()){
   const key=playerScoreKey(removed.name);
   const nextNames=savedNames.filter(name=>playerScoreKey(name)!==key);
   setSavedNames(nextNames);writeStorage('player-names',nextNames);
  }
 };
 const movePlayer=(id:string,direction:'up'|'down')=>setPlayers(current=>movePlayerInRoster(current,id,direction));
 const startGame=(landscapeForDraw:boolean)=>{
  if(!selected)return;
  const clean=players.map(player=>({...player,name:player.name.trim()}));
  const names=clean.map(player=>playerScoreKey(player.name));
  const valid=clean.length>=selected.minPlayers&&clean.every(player=>player.name.length>0)&&new Set(names).size===names.length;
  setInvalid(!valid);
  if(!valid)return;
  setTournament(current=>registerTournamentPlayers(current,clean.map(player=>player.name)));
  const nextSession:Session={sessionId:createSessionId(),game:selected,players:clean,landscapeForDraw:selected.id==='draw'&&landscapeForDraw};
  writeStorage('active-session',serializeSession(nextSession));
  setResumeConfirmed(true);
  setSession(nextSession);
  setSelected(null);setPage('home');
 };
 const requestExitSession=()=>setExitConfirmation(true);
 const exitSession=()=>{
  setExitConfirmation(false);
  if(session)clearSessionState(session.sessionId);
  removeStorage('active-session');
  setResumeConfirmed(true);
  setSession(null);setPage('home');setSelected(null);
 };
 const openPage=(target:Page)=>{setPage(target);setSelected(null);};
  // Fade route content only; never transform this parent so fixed FABLE navigation stays viewport-anchored.
  const screenKey=session?`session:${session.sessionId}:${session.game.id}`:selected?`setup:${selected.id}`:page;

 useEffect(()=>{
  if(!Capacitor.isNativePlatform())return;
  let active=true;
  let listener:{remove:()=>Promise<void>}|null=null;
  void CapacitorApp.addListener('backButton',({canGoBack})=>{
   const action=resolveNativeBackAction({
    hasSession:session!==null,
    hasSelectedGame:selected!==null,
    page,
    canGoBack:Boolean(canGoBack),
   });
   if(action==='exit-session'){setExitConfirmation(true);return;}
   if(action==='close-setup'){setSelected(null);return;}
   if(action==='home'){openPage('home');return;}
   if(action==='browser-history'){window.history.back();return;}
   void CapacitorApp.exitApp();
  }).then(handle=>{
   if(active)listener=handle;
   else void handle.remove();
  }).catch(()=>undefined);
  return ()=>{
   active=false;
   if(listener)void listener.remove();
  };
 },[session,selected,page]);

 return (
  <main
   onClick={event=>{
    const target=event.target;
    if(!(target instanceof Element))return;
    const button=target.closest('button');
    if(!button)return;
    const classes=Array.from(button.classList);
    const cue=resolveUiSoundCue(classes,button.dataset.sound);
    playUiSound(preferences.sound,cue,preferences.masterVolume,preferences.effectsVolume);
    triggerHaptic(preferences.haptics,resolveHapticCue(classes));
    if(preferences.sound)startThemeAmbience(true,preferences.masterVolume,preferences.musicVolume,theme.id);
   }}
   dir={preferences.language === "ar" ? "rtl" : "ltr"} className={preferences.reducedMotion?'fable-app reduced-motion':'fable-app'} data-theme={theme.id} data-orientation={activeOrientation} data-screen={session ? "session" : selected ? "setup" : page}>
   <div className="app-background-glow"/>
   <div className="app-frame">
    <div key={screenKey} className="fable-route-transition">
    {session && resumeConfirmed
      ? <SessionLoadBoundary
          key={session.sessionId}
          title={copy.gameLoadErrorTitle}
          message={copy.gameLoadFailed}
          backLabel={copy.backGames}
          onExit={exitSession}
        >
          <Suspense fallback={<div className="session-loading" role="status" aria-live="polite"><span className="session-loading-indicator" aria-hidden="true"/><span>{copy.loading}</span></div>}>
            <LazyGameSession sessionId={session.sessionId} game={session.game} players={session.players} language={preferences.language} onExit={requestExitSession} onAward={awardPoints} tournament={rankTournament(tournament)} onResetTournament={resetTournament}/>
          </Suspense>
        </SessionLoadBoundary>
      : selected
        ? <SetupScreen game={selected} players={players} language={preferences.language} copy={copy} onName={updatePlayer} onAdd={addPlayer} onRemove={removePlayer} onMove={movePlayer} onBack={()=>setSelected(null)} onStart={startGame} invalid={invalid}/>
        : page==='home'
          ? <HomeScreen games={GAMES} language={preferences.language} copy={copy} theme={theme} onSelect={chooseGame} onSurpriseGame={launchSurpriseGame} onLanguageChange={(language)=>updatePreferences({language})} onPage={openPage} tournament={rankTournament(tournament)} onResetTournament={resetTournament} reducedMotion={preferences.reducedMotion}/>
          : <SettingsScreen preferences={preferences} copy={copy} onChange={updatePreferences} onBack={()=>openPage('home')}/>
    }
    </div>
   </div>
   {session && exitConfirmation && <div className="session-exit-gate" role="alertdialog" aria-modal="true" aria-labelledby="session-exit-title" aria-describedby="session-exit-description">
    <section className="session-exit-gate__card">
     <span className="session-resume-gate__mark" aria-hidden="true">✦</span>
     <span className="eyebrow">FABLE · GAME NIGHT</span>
     <h1 id="session-exit-title">{copy.exitSessionTitle}</h1>
     <p id="session-exit-description">{copy.exitSessionDescription}</p>
     <div className="session-exit-gate__actions">
      <button type="button" className="secondary-button" onClick={()=>setExitConfirmation(false)}>{copy.keepPlaying}</button>
      <button type="button" className="primary-button" onClick={exitSession}>{copy.exitSessionAction}</button>
     </div>
    </section>
   </div>}
   {session && !resumeConfirmed && <div className="session-resume-gate" role="dialog" aria-modal="true" aria-labelledby="session-resume-title">
    <section className="session-resume-gate__card">
     <span className="session-resume-gate__mark" aria-hidden="true">✦</span>
     <span className="eyebrow">FABLE · SESSION RESTORED</span>
     <h1 id="session-resume-title">{copy.sessionResumeTitle}</h1>
     <p>{copy.sessionResumeDescription}</p>
     <button type="button" className="primary-button" onClick={()=>setResumeConfirmed(true)}>{copy.sessionResumeContinue}</button>
    </section>
   </div>}
  </main>
 );
}