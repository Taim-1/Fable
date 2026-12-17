import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import { messages } from '@/i18n/messages';
import { mafiaSessionCopy, modeCopy, roleInstructions, roleText } from '@/i18n/mafia';
import { formatNumber } from '@/i18n/format';
import { FableTopBar } from '@/app/components/FableTopBar';
import { GameHero } from '@/app/components/GameHero';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';
import { useSessionState } from '@/app/session/useSessionState';
import { LocalTransport } from '@/core/local-transport';
import type { GameTransport } from '@/core/game-transport';
import { createViewerForDevice } from '@/core/seat';
import { createRandomSeed, createSeededRandom } from '@/core/seeded-random';
import { PRIVATE_REVEAL_TIMEOUT_MS } from '@/core/private-reveal';
import {
  createMafiaSession,
  getMafiaModeratorSeat,
  restoreMafiaSession,
  type LegacyMafiaCheckpoint,
} from '@/games/mafia/session-adapter';
import {
  defaultMafiaRoleCounts,
  getLivingRoleIds,
  isMafiaRole,
  NO_ELIMINATION_TARGET,
  validateMafiaRoleCounts,
  type MafiaRole,
  type MafiaRoleCounts,
} from '@/games/mafia/rules';
import {
  mafiaEngine,
  validateMafiaState,
  type MafiaAction,
  type MafiaConfig,
  type MafiaPhase,
  type MafiaState,
  type MafiaView,
} from '@/games/mafia/engine';
import type { GameViewer, Seat } from '@/core/seat';

interface Props {
  readonly sessionId?: string;
  readonly game: GameDefinition;
  readonly players: readonly Player[];
  readonly language: Language;
  readonly onExit: () => void;
  readonly onAward: (playerName: string, points: number, gameId: GameDefinition['id']) => void;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onResetTournament: () => boolean;
}

type ModeratorMode = 'pass' | 'external';
type RoleCountKey = keyof MafiaRoleCounts;

function currentActorId(state: MafiaState): string | null {
  const roleOf = (id: string): MafiaRole => state.assignments.find(item => item.playerId === id)?.role ?? 'citizen';
  const voters = state.aliveIds.filter(id => roleOf(id) === 'citizen' || roleOf(id) === 'good-leader');
  switch (state.phase) {
    case 'role-handoff':
    case 'role-confirm':
    case 'role-card':
      return state.players[state.roleIndex]?.id ?? null;
    case 'mafia-handoff':
    case 'mafia-action':
      return state.nightKillerId;
    case 'silencer-handoff':
    case 'silencer-action':
      return getLivingRoleIds(state.assignments, state.aliveIds, 'silencer-mafia')[state.silencerIndex] ?? null;
    case 'doctor-handoff':
    case 'doctor-action':
      return getLivingRoleIds(state.assignments, state.aliveIds, 'doctor')[state.doctorIndex] ?? null;
    case 'detective-handoff':
    case 'detective-action':
    case 'detective-result':
      return getLivingRoleIds(state.assignments, state.aliveIds, 'detective')[state.detectiveIndex] ?? null;
    case 'sniper-handoff':
    case 'sniper-action':
      return state.sniperIdsForNight[state.sniperIndex] ?? null;
    case 'leader-handoff':
    case 'leader-reveal':
      return state.leaderPromptIds[state.leaderPromptIndex] ?? null;
    case 'boss-revenge-handoff':
    case 'boss-revenge-action':
    case 'good-boy-handoff':
    case 'good-boy-action':
      return state.pendingEliminations[0]?.playerId ?? null;
    case 'vote-handoff':
    case 'vote':
      return voters[state.voterIndex] ?? null;
    default:
      return null;
  }
}

function seatForAction(state: MafiaState, action: MafiaAction): Seat | null {
  if (state.moderatorMode === 'external') return getMafiaModeratorSeat(state);
  if ([
    'start-match',
    'continue-moderator-setup',
    'begin-night',
    'advance-day-report',
    'start-day-vote',
    'advance-vote-result',
    'complete-moderator-return',
    'claim-winner-award',
  ].includes(action.type)) return state.seats[0] ?? null;
  const actorId = currentActorId(state);
  return state.seats.find(seat => seat.playerId === actorId) ?? state.seats[0] ?? null;
}

type MafiaGameTransport = GameTransport<MafiaAction, GameViewer, MafiaView>;

function createMafiaLocalTransport(
  state: MafiaState,
  onCommit: (nextState: MafiaState) => void,
): MafiaGameTransport {
  const deviceId = state.seats[0]?.deviceId ?? 'fable-pass-and-play';
  const viewerSeats = [
    ...state.seats,
    ...(state.moderatorSeat ? [state.moderatorSeat] : []),
  ];
  const config: MafiaConfig = {
    players: state.players,
    seats: state.seats,
    moderatorMode: state.moderatorMode,
    roleCounts: state.roleCounts,
    ...(state.moderatorSeat ? { moderatorSeat: state.moderatorSeat } : {}),
  };
  return new LocalTransport(
    mafiaEngine,
    config,
    () => 0,
    deviceId,
    viewerSeats,
    state,
    onCommit,
    validateMafiaState,
  );
}

function moderatorPrompt(language: Language, phase: MafiaPhase, fallback: string): string {
  const copy = modeCopy[language];
  if (phase === 'moderator-setup') return copy.roleSetupScript;
  if (phase === 'night-intro') return copy.nightScript;
  if (phase === 'mafia-handoff' || phase === 'mafia-action') return copy.killScript;
  if (phase === 'silencer-handoff' || phase === 'silencer-action') return copy.silenceScript;
  if (phase === 'doctor-handoff' || phase === 'doctor-action') return copy.doctorScript;
  if (phase === 'detective-handoff' || phase === 'detective-action' || phase === 'detective-result') return copy.detectiveScript;
  if (phase === 'sniper-handoff' || phase === 'sniper-action') return copy.sniperScript;
  if (phase === 'day-report' || phase === 'day-discussion') return copy.dayScript;
  if (phase === 'vote-handoff' || phase === 'vote') return copy.voteScript;
  if (phase === 'vote-result') return copy.voteResultScript;
  if (phase === 'boss-revenge-handoff' || phase === 'boss-revenge-action') return copy.bossRevengePrompt;
  if (phase === 'good-boy-handoff' || phase === 'good-boy-action') return copy.goodBoyPrompt;
  if (phase === 'leader-handoff' || phase === 'leader-reveal') return copy.goodLeaderPrompt;
  if (phase === 'result') return copy.resultScript;
  return fallback;
}

export function MafiaEngineSession({
  sessionId,
  game,
  players,
  language,
  onExit,
  onAward,
  tournament,
  onResetTournament,
}: Props): JSX.Element {
  const copy = messages[language];
  const setupCopy = modeCopy[language];
  const [roleCounts, setRoleCounts] = useSessionState<MafiaRoleCounts>(
    sessionId,
    'mafia.role-counts',
    () => defaultMafiaRoleCounts(players.length),
  );
  const [moderatorMode, setModeratorMode] = useSessionState<ModeratorMode>(sessionId, 'mafia.moderator-mode', 'pass');
  const [roleSeed, setRoleSeed] = useSessionState(sessionId, 'mafia.role-seed', createRandomSeed);
  const [engineState, setEngineState] = useSessionState<MafiaState | null>(sessionId, 'mafia.engine-state', null);

  // Read legacy fields only to migrate existing saved matches once into the engine snapshot.
  const [legacyPhase, setLegacyPhase] = useSessionState<string>(sessionId, 'mafia.phase', 'intro');
  const [legacyRoleIndex] = useSessionState(sessionId, 'mafia.role-index', 0);
  const [legacyAlive] = useSessionState<readonly string[]>(sessionId, 'mafia.alive', players.map(player => player.id));
  const [legacyMafiaTarget] = useSessionState(sessionId, 'mafia.mafia-target', '');
  const [legacySilencedTargets] = useSessionState<readonly string[]>(sessionId, 'mafia.silenced-targets', []);
  const [legacySilencerIndex] = useSessionState(sessionId, 'mafia.silencer-index', 0);
  const [legacyDoctorTargets] = useSessionState<readonly string[]>(sessionId, 'mafia.doctor-targets', []);
  const [legacyDoctorIndex] = useSessionState(sessionId, 'mafia.doctor-index', 0);
  const [legacyDetectiveTarget] = useSessionState(sessionId, 'mafia.detective-target', '');
  const [legacyDetectiveIndex] = useSessionState(sessionId, 'mafia.detective-index', 0);
  const [legacyInvestigationLog] = useSessionState<readonly { detectiveId: string; targetId: string }[]>(sessionId, 'mafia.investigation-log', []);
  const [legacySniperShots] = useSessionState<readonly { sniperId: string; targetId: string }[]>(sessionId, 'mafia.sniper-shots', []);
  const [legacySniperUsedIds] = useSessionState<readonly string[]>(sessionId, 'mafia.sniper-used-ids', []);
  const [legacySnipersForNight] = useSessionState<readonly string[]>(sessionId, 'mafia.snipers-for-night', []);
  const [legacySniperIndex] = useSessionState(sessionId, 'mafia.sniper-index', 0);
  const [legacyRevealedGoodLeaderIds] = useSessionState<readonly string[]>(sessionId, 'mafia.revealed-good-leaders', []);
  const [legacyLeaderPromptIds] = useSessionState<readonly string[]>(sessionId, 'mafia.leader-prompt-ids', []);
  const [legacyLeaderPromptIndex] = useSessionState(sessionId, 'mafia.leader-prompt-index', 0);
  const [legacyPendingLeaderVote] = useSessionState<{ voterIds: readonly string[]; targetIds: readonly string[] } | null>(sessionId, 'mafia.pending-leader-vote', null);
  const [legacyPendingEliminations] = useSessionState<readonly { playerId: string; ability: 'boss-revenge' | 'good-boy' }[]>(sessionId, 'mafia.pending-eliminations', []);
  const [legacyEliminationContinuation] = useSessionState<'day-report' | 'vote-result'>(sessionId, 'mafia.elimination-continuation', 'day-report');
  const [legacyModeratorReturnDestination] = useSessionState<'vote-result' | 'result' | null>(sessionId, 'mafia.moderator-return-destination', null);
  const [legacyVoterIndex] = useSessionState(sessionId, 'mafia.voter-index', 0);
  const [legacyVotes] = useSessionState<readonly string[]>(sessionId, 'mafia.votes', []);
  const [legacyVoteVoters] = useSessionState<readonly string[]>(sessionId, 'mafia.vote-voters', []);
  const [legacyRound] = useSessionState(sessionId, 'mafia.round', 1);
  const [legacyWinner] = useSessionState<'mafia' | 'town' | null>(sessionId, 'mafia.winner', null);
  const [legacyAwardClaimed] = useSessionState(sessionId, 'mafia.award-claimed', false);
  const [legacyNightSaved] = useSessionState(sessionId, 'mafia.night-saved', false);
  const [legacyLastEliminatedIds] = useSessionState<readonly string[]>(sessionId, 'mafia.last-eliminated-ids', []);

  const legacyCheckpoint: LegacyMafiaCheckpoint = {
    phase: legacyPhase,
    round: legacyRound,
    roleIndex: legacyRoleIndex,
    alive: legacyAlive,
    mafiaTarget: legacyMafiaTarget,
    silencedTargets: legacySilencedTargets,
    silencerIndex: legacySilencerIndex,
    doctorTargets: legacyDoctorTargets,
    doctorIndex: legacyDoctorIndex,
    detectiveTarget: legacyDetectiveTarget,
    detectiveIndex: legacyDetectiveIndex,
    investigationLog: legacyInvestigationLog,
    sniperShots: legacySniperShots,
    sniperUsedIds: legacySniperUsedIds,
    snipersForNight: legacySnipersForNight,
    sniperIndex: legacySniperIndex,
    revealedGoodLeaderIds: legacyRevealedGoodLeaderIds,
    leaderPromptIds: legacyLeaderPromptIds,
    leaderPromptIndex: legacyLeaderPromptIndex,
    pendingLeaderVote: legacyPendingLeaderVote,
    pendingEliminations: legacyPendingEliminations,
    eliminationContinuation: legacyEliminationContinuation,
    moderatorReturnDestination: legacyModeratorReturnDestination,
    voterIndex: legacyVoterIndex,
    votes: legacyVotes,
    voteVoters: legacyVoteVoters,
    winner: legacyWinner,
    awardClaimed: legacyAwardClaimed,
    nightSaved: legacyNightSaved,
    lastEliminatedIds: legacyLastEliminatedIds,
  };

  const engineValidation = engineState ? validateMafiaState(engineState) : null;
  const validEngineState = engineValidation?.ok ? engineValidation.value : null;
  const legacyRestore = useMemo(() => {
    if (validEngineState || legacyPhase === 'intro') return null;
    return restoreMafiaSession(players, moderatorMode, roleCounts, createSeededRandom(roleSeed), legacyCheckpoint);
  }, [
    validEngineState,
    legacyPhase,
    players,
    moderatorMode,
    roleCounts,
    roleSeed,
    legacyCheckpoint.phase,
    legacyCheckpoint.round,
    legacyCheckpoint.roleIndex,
    legacyCheckpoint.alive,
    legacyCheckpoint.mafiaTarget,
    legacyCheckpoint.silencedTargets,
    legacyCheckpoint.silencerIndex,
    legacyCheckpoint.doctorTargets,
    legacyCheckpoint.doctorIndex,
    legacyCheckpoint.detectiveTarget,
    legacyCheckpoint.detectiveIndex,
    legacyCheckpoint.investigationLog,
    legacyCheckpoint.sniperShots,
    legacyCheckpoint.sniperUsedIds,
    legacyCheckpoint.snipersForNight,
    legacyCheckpoint.sniperIndex,
    legacyCheckpoint.revealedGoodLeaderIds,
    legacyCheckpoint.leaderPromptIds,
    legacyCheckpoint.leaderPromptIndex,
    legacyCheckpoint.pendingLeaderVote,
    legacyCheckpoint.pendingEliminations,
    legacyCheckpoint.eliminationContinuation,
    legacyCheckpoint.moderatorReturnDestination,
    legacyCheckpoint.voterIndex,
    legacyCheckpoint.votes,
    legacyCheckpoint.voteVoters,
    legacyCheckpoint.winner,
    legacyCheckpoint.awardClaimed,
    legacyCheckpoint.nightSaved,
    legacyCheckpoint.lastEliminatedIds,
  ]);
  const activeState = validEngineState ?? (legacyRestore?.ok ? legacyRestore.value : null);
  const engineStateRef = useRef<MafiaState | null>(activeState);
  const awardProcessedRef = useRef(Boolean(activeState?.winnerAwardClaimed));
  const [error, setError] = useState('');

  const localTransport = useMemo(() => {
    if (!activeState) return null;
    return createMafiaLocalTransport(activeState, nextState => {
      engineStateRef.current = nextState;
      setEngineState(nextState);
    });
  }, [activeState, setEngineState]);

  useEffect(() => {
    engineStateRef.current = activeState;
  }, [activeState]);

  useEffect(() => {
    if (!validEngineState && legacyRestore?.ok) {
      engineStateRef.current = legacyRestore.value;
      setEngineState(legacyRestore.value);
    }
  }, [validEngineState, legacyRestore, setEngineState]);

  const dispatch = useCallback((action: MafiaAction): boolean => {
    const current = engineStateRef.current;
    if (!current || !localTransport) {
      setError(copy.result);
      return false;
    }
    const seat = seatForAction(current, action);
    if (!seat) {
      setError(copy.result);
      return false;
    }
    const transition = localTransport.dispatch(seat.id, action, Date.now());
    if (!transition.ok) {
      setError(copy.result);
      return false;
    }
    setError('');
    return true;
  }, [copy.result, localTransport]);

  useEffect(() => {
    if (!activeState || activeState.phase !== 'role-card' || activeState.moderatorMode !== 'pass') return;
    const concealRole = () => dispatch({ type: 'advance-role-card' });
    const timeout = window.setTimeout(concealRole, PRIVATE_REVEAL_TIMEOUT_MS);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') concealRole();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', concealRole);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', concealRole);
    };
  }, [activeState?.phase, activeState?.roleIndex, activeState?.moderatorMode, dispatch]);

  useEffect(() => {
    if (!activeState || activeState.phase !== 'result' || activeState.winnerAwardClaimed || awardProcessedRef.current) return;
    const seat = seatForAction(activeState, { type: 'claim-winner-award' });
    if (!seat) return;
    if (!localTransport) return;
    const claimed = localTransport.dispatch(seat.id, { type: 'claim-winner-award' }, Date.now());
    if (!claimed.ok) return;
    awardProcessedRef.current = true;
    activeState.winnerAwardPlayerIds.forEach(id => {
      const player = players.find(item => item.id === id);
      if (player) onAward(player.name, 3, 'mafia');
    });
  }, [activeState, localTransport, onAward, players]);

  const [mafiaTarget, setMafiaTarget] = useState('');
  const [silencerTarget, setSilencerTarget] = useState('');
  const [doctorTarget, setDoctorTarget] = useState('');
  const [detectiveTarget, setDetectiveTarget] = useState('');
  const [sniperTarget, setSniperTarget] = useState('');
  const [eliminationTarget, setEliminationTarget] = useState('');
  const [voteTarget, setVoteTarget] = useState('');
  const [goodLeaderDeclaredAloud, setGoodLeaderDeclaredAloud] = useState(false);

  const phase: MafiaPhase | 'intro' = activeState?.phase ?? 'intro';
  const assignments = activeState?.assignments ?? [];
  const aliveIds = activeState?.aliveIds ?? players.map(player => player.id);
  const roleFor = (id: string): MafiaRole => assignments.find(item => item.playerId === id)?.role ?? 'citizen';
  const alivePlayers = players.filter(player => aliveIds.includes(player.id));
  const currentActor = activeState ? currentActorId(activeState) : null;
  const viewSeat = activeState
    ? activeState.moderatorMode === 'external'
      ? getMafiaModeratorSeat(activeState)
      : activeState.seats.find(seat => seat.playerId === currentActor) ?? activeState.seats[0] ?? null
    : null;
  const transportSeats = activeState
    ? [...activeState.seats, ...(activeState.moderatorSeat ? [activeState.moderatorSeat] : [])]
    : [];
  const viewer = activeState && viewSeat
    ? createViewerForDevice(transportSeats, viewSeat.deviceId, viewSeat.id)
    : null;
  const viewResult = localTransport && viewer ? localTransport.getView(viewer) : null;
  const view = viewResult?.ok ? viewResult.value : null;
  const currentActorPlayerId = view?.currentActorId ?? currentActor;
  const actionPlayerName = (id: string | null | undefined): string => players.find(player => player.id === id)?.name ?? '';
  const activePlayers = view?.aliveIds
    ? players.filter(player => view.aliveIds.includes(player.id))
    : alivePlayers;
  const currentVoter = players.find(player => player.id === currentActorPlayerId);
  const currentElimination = activeState?.pendingEliminations[0] ?? null;
  const mafiaAssignments = assignments.filter(item => isMafiaRole(item.role));
  const livingMafiaIds = mafiaAssignments.filter(item => aliveIds.includes(item.playerId)).map(item => item.playerId);
  const currentSilencerId = activeState
    ? getLivingRoleIds(assignments, aliveIds, 'silencer-mafia')[activeState.silencerIndex] ?? null
    : null;
  const currentDoctorId = activeState
    ? getLivingRoleIds(assignments, aliveIds, 'doctor')[activeState.doctorIndex] ?? null
    : null;
  const currentDetectiveId = activeState
    ? getLivingRoleIds(assignments, aliveIds, 'detective')[activeState.detectiveIndex] ?? null
    : null;
  const currentSniperId = activeState?.sniperIdsForNight[activeState.sniperIndex] ?? null;
  const currentSilenceNotice = view?.silencedForDayIds.length
    ? mafiaSessionCopy[language].silencedTodayPrefix + view.silencedForDayIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')
    : '';
  const citizenCount = players.length - 1 - roleCounts.regularMafia - roleCounts.silencerMafia - roleCounts.doctors - roleCounts.detectives - roleCounts.snipers - roleCounts.goodLeaders - roleCounts.goodBoys;
  const roleConfigurationValid = (() => {
    try {
      validateMafiaRoleCounts(players.length, roleCounts);
      return true;
    } catch {
      return false;
    }
  })();
  const roleCountCanChange = (key: RoleCountKey, delta: number): boolean => {
    const next = { ...roleCounts, [key]: roleCounts[key] + delta };
    try {
      validateMafiaRoleCounts(players.length, next);
      return true;
    } catch {
      return false;
    }
  };
  const changeRoleCount = (key: RoleCountKey, delta: number): void => {
    const next = { ...roleCounts, [key]: roleCounts[key] + delta };
    try {
      validateMafiaRoleCounts(players.length, next);
      setRoleCounts(next);
    } catch {
      setError(setupCopy.invalidRoles);
    }
  };

  const startRoles = (): void => {
    if (!roleConfigurationValid) return;
    const created = createMafiaSession(players, moderatorMode, roleCounts, createSeededRandom(roleSeed));
    if (!created.ok) {
      setError(setupCopy.invalidRoles);
      return;
    }
    const seat = seatForAction(created.value, { type: 'start-match' });
    if (!seat) {
      setError(copy.result);
      return;
    }
    const transport = createMafiaLocalTransport(created.value, nextState => {
      engineStateRef.current = nextState;
      setEngineState(nextState);
    });
    const started = transport.dispatch(seat.id, { type: 'start-match' }, Date.now());
    if (!started.ok) {
      setError(copy.result);
      return;
    }
    awardProcessedRef.current = false;
    setError('');
  };

  const resetMatch = (): void => {
    engineStateRef.current = null;
    awardProcessedRef.current = false;
    setEngineState(null);
    setLegacyPhase('intro');
    setRoleSeed(createRandomSeed());
    setMafiaTarget('');
    setSilencerTarget('');
    setDoctorTarget('');
    setDetectiveTarget('');
    setSniperTarget('');
    setEliminationTarget('');
    setVoteTarget('');
    setGoodLeaderDeclaredAloud(false);
    setError('');
  };

  const beginNight = (): void => {
    setMafiaTarget('');
    setSilencerTarget('');
    setDoctorTarget('');
    setDetectiveTarget('');
    setSniperTarget('');
    setVoteTarget('');
    setGoodLeaderDeclaredAloud(false);
    dispatch({ type: 'begin-night' });
  };

  const nightTargetList = (): readonly Player[] => {
    const targets = new Set(view?.availableTargetIds ?? []);
    return activePlayers.filter(player => targets.has(player.id));
  };

  const chooseMafiaTarget = (): void => {
    if (!mafiaTarget) return;
    if (dispatch({ type: 'submit-mafia-kill', targetId: mafiaTarget })) setMafiaTarget('');
  };
  const chooseSilencerTarget = (): void => {
    if (!silencerTarget) return;
    if (dispatch({ type: 'submit-silencer-target', targetId: silencerTarget })) setSilencerTarget('');
  };
  const submitDoctorTarget = (): void => {
    if (!doctorTarget) return;
    if (dispatch({ type: 'submit-doctor-target', targetId: doctorTarget })) setDoctorTarget('');
  };
  const chooseDetectiveTarget = (): void => {
    if (!detectiveTarget) return;
    if (dispatch({ type: 'submit-detective-target', targetId: detectiveTarget })) setDetectiveTarget('');
  };
  const closeInvestigation = (): void => {
    setDetectiveTarget('');
    dispatch({ type: 'close-investigation' });
  };
  const submitSniperShot = (): void => {
    if (!sniperTarget) return;
    if (dispatch({ type: 'submit-sniper-shot', targetId: sniperTarget })) setSniperTarget('');
  };
  const skipSniperShot = (): void => {
    setSniperTarget('');
    dispatch({ type: 'skip-sniper-shot' });
  };
  const resolvePendingElimination = (targetId: string | null): void => {
    if (dispatch({ type: 'resolve-elimination', targetId })) setEliminationTarget('');
  };
  const startVote = (): void => {
    setVoteTarget('');
    setGoodLeaderDeclaredAloud(false);
    dispatch({ type: 'start-day-vote' });
  };
  const castVote = (): void => {
    if (!voteTarget) return;
    const submitted = dispatch({
      type: 'submit-day-vote',
      targetId: voteTarget,
      ...(goodLeaderDeclaredAloud ? { declaredGoodLeaderAloud: true } : {}),
    });
    if (submitted) {
      setVoteTarget('');
      setGoodLeaderDeclaredAloud(false);
    }
  };

  const phaseForLabel = phase === 'moderator-setup'
    ? setupCopy.title
    : phase === 'result'
      ? copy.result
      : phase === 'night-intro' || phase.startsWith('mafia') || phase.startsWith('silencer') ||
        phase.startsWith('doctor') || phase.startsWith('detective') || phase.startsWith('sniper')
        ? copy.night
        : phase.startsWith('vote') || phase === 'day-discussion'
          ? copy.vote
          : copy.day;
  const eliminatedText = (ids: readonly string[]): string => ids
    .map(id => actionPlayerName(id) + ' · ' + copy.eliminated + ' · ' + roleText[language][roleFor(id)])
    .join(' · ');
  const dayReportText = (): string => {
    if (!activeState) return '';
    const killed = activeState.lastEliminatedIds.length
      ? eliminatedText(activeState.lastEliminatedIds)
      : activeState.nightSaved
        ? copy.saved
        : mafiaSessionCopy[language].noKillTonight;
    const silenced = activeState.silencedForDayIds.length
      ? mafiaSessionCopy[language].silencedPrefix + activeState.silencedForDayIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')
      : '';
    return [killed, silenced].filter(Boolean).join(' · ');
  };
  const voteResultText = (): string => {
    if (!activeState?.voteOutcome) return setupCopy.noElimination;
    if (activeState.voteOutcome.noElimination) return setupCopy.noElimination;
    if (activeState.voteOutcome.tied) return copy.tie;
    const removed = activeState.lastEliminatedIds.length
      ? activeState.lastEliminatedIds
      : activeState.voteOutcome.winnerId
        ? [activeState.voteOutcome.winnerId]
        : [];
    return eliminatedText(removed);
  };

  const moderatorView = view?.moderator ?? null;
  const moderatorAssignments = moderatorView?.assignments ?? view?.publicRoleAssignments ?? [];
  const moderatorAliveIds = view?.aliveIds ?? aliveIds;

  return (
    <section className="session-screen mafia-session" style={{ '--game-accent': game.accent } as CSSProperties}>
      <FableTopBar backLabel={copy.backGames} onBack={onExit} meta={formatNumber(language, activeState?.round ?? 1, 2)} />
      <GameHero
        gameId={game.id}
        accent={game.accent}
        eyebrow={mafiaSessionCopy[language].mafiaEyebrow}
        title={game.name[language]}
        variant="session"
      />

      {moderatorMode === 'external' && moderatorView && (
        <aside className="moderator-console">
          <div className="moderator-console-heading">
            <span className="eyebrow">{setupCopy.moderatorTitle}</span>
            <span className="moderator-console-stage">{phaseForLabel} · {activeState?.round ?? 1}</span>
          </div>
          <p>{setupCopy.moderatorBody}</p>
          <div className="moderator-console-script">{moderatorPrompt(language, phase, setupCopy.moderatorBody)}</div>
          <div className="moderator-console-stats">
            <span>{setupCopy.alive}: {activePlayers.length}</span>
            <span>{copy.mafia}: {livingMafiaIds.length}</span>
            <span>{copy.out}: {players.length - activePlayers.length}</span>
          </div>
          <div className="moderator-action-log">
            {moderatorView.mafiaTargetId && (
              <div><strong>{setupCopy.killTargetLabel}</strong><span>{actionPlayerName(moderatorView.mafiaTargetId)}</span></div>
            )}
            {moderatorView.silencedTargetIds.length > 0 && (
              <div><strong>{setupCopy.silencedLabel}</strong><span>{moderatorView.silencedTargetIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>
            )}
            {moderatorView.doctorTargetIds.length > 0 && (
              <div><strong>{setupCopy.protectedLabel}</strong><span>{moderatorView.doctorTargetIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>
            )}
            {moderatorView.investigationLog.length > 0 && (
              <div>
                <strong>{setupCopy.investigationLabel}</strong>
                <span>{moderatorView.investigationLog.map(item =>
                  actionPlayerName(item.detectiveId) + ' → ' + actionPlayerName(item.targetId) + ' (' + roleText[language][item.targetRole] + ')',
                ).join(' · ')}</span>
              </div>
            )}
            {moderatorView.sniperShots.length > 0 && (
              <div><strong>{roleText[language].sniper}</strong><span>{moderatorView.sniperShots.map(shot =>
                actionPlayerName(shot.sniperId) + ' → ' + actionPlayerName(shot.targetId),
              ).join(' · ')}</span></div>
            )}
          </div>
          <div className="moderator-roster">
            {players.map(player => {
              const assignment = moderatorAssignments.find(item => item.playerId === player.id);
              return (
                <div className={!moderatorAliveIds.includes(player.id) ? 'moderator-player is-out' : 'moderator-player'} key={player.id}>
                  <span><strong>{player.name}</strong><small>{assignment ? roleText[language][assignment.role] : ''}</small></span>
                  <em>{moderatorAliveIds.includes(player.id) ? setupCopy.alive : setupCopy.eliminated}</em>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {phase === 'intro' && (
        <div className="session-card session-intro">
          <span className="session-emblem">✦</span>
          <span className="eyebrow">{copy.players} · {players.length}</span>
          <h2>{game.name[language]}</h2>
          <p>{game.description[language]}</p>
          <div className="session-note">{copy.private}</div>
          <section className="mafia-mode-picker">
            <h3>{setupCopy.title}</h3>
            <button type="button" className={moderatorMode === 'pass' ? 'mafia-mode-card selected' : 'mafia-mode-card'} aria-pressed={moderatorMode === 'pass'} onClick={() => setModeratorMode('pass')}>
              <span className="mafia-mode-icon">↻</span><span><strong>{setupCopy.passTitle}</strong><small>{setupCopy.passBody}</small></span><i>{moderatorMode === 'pass' ? '✓' : ''}</i>
            </button>
            <button type="button" className={moderatorMode === 'external' ? 'mafia-mode-card selected' : 'mafia-mode-card'} aria-pressed={moderatorMode === 'external'} onClick={() => setModeratorMode('external')}>
              <span className="mafia-mode-icon">♜</span><span><strong>{setupCopy.externalTitle}</strong><small>{setupCopy.externalBody}</small></span><i>{moderatorMode === 'external' ? '✓' : ''}</i>
            </button>
          </section>
          <section className="mafia-count-panel">
            <div className="mafia-count-heading"><h3>{setupCopy.countTitle}</h3><span>{players.length} {copy.players}</span></div>
            <div className="mafia-count-row fixed"><span>{roleText[language]['mafia-boss']}</span><strong>1</strong></div>
            {([
              ['regularMafia', 'mafia'],
              ['silencerMafia', 'silencer-mafia'],
              ['doctors', 'doctor'],
              ['detectives', 'detective'],
              ['snipers', 'sniper'],
              ['goodLeaders', 'good-leader'],
              ['goodBoys', 'good-boy'],
            ] as const).map(([key]) => (
              <div className="mafia-count-row" key={key}>
                <span>{setupCopy.roles[key]}</span>
                <div className="mafia-count-control">
                  <button type="button" onClick={() => changeRoleCount(key, -1)} disabled={roleCounts[key] === 0} aria-label={mafiaSessionCopy[language].decreaseRole(setupCopy.roles[key])}>−</button>
                  <strong>{formatNumber(language, roleCounts[key])}</strong>
                  <button type="button" onClick={() => changeRoleCount(key, 1)} disabled={!roleCountCanChange(key, 1)} aria-label={mafiaSessionCopy[language].increaseRole(setupCopy.roles[key])}>＋</button>
                </div>
              </div>
            ))}
            <div className="mafia-count-row citizens"><span>{roleText[language].citizen}</span><strong>{formatNumber(language, citizenCount)}</strong></div>
            <p>{setupCopy.bossFixed}. {setupCopy.autoCitizens}</p>
            {!roleConfigurationValid && <p className="validation-message">{setupCopy.invalidRoles}</p>}
          </section>
          <GameRulesPanel gameId="mafia" language={language} />
          {error && <p className="validation-message" role="alert">{error}</p>}
          <button className="primary-button" disabled={!roleConfigurationValid} onClick={startRoles}>{copy.start} <span>↗</span></button>
        </div>
      )}

      {phase === 'moderator-setup' && (
        <div className="session-card moderator-setup-card">
          <span className="session-emblem">♜</span>
          <span className="eyebrow">{setupCopy.moderatorTitle}</span>
          <h2>{setupCopy.title}</h2>
          <p>{mafiaSessionCopy[language].moderatorSetupReview}</p>
          <div className="session-note">{mafiaSessionCopy[language].moderatorOnly}</div>
          <button className="primary-button" onClick={() => dispatch({ type: 'continue-moderator-setup' })}>{copy.continue} <span>↗</span></button>
        </div>
      )}

      {phase === 'role-handoff' && (
        <div className="session-card handoff-card">
          <span className="step-label">{activeState!.roleIndex + 1}/{players.length}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{players[activeState!.roleIndex]?.name}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'reveal-role' })}>{copy.reveal} <span>↗</span></button>
        </div>
      )}

      {phase === 'role-confirm' && (
        <div className="session-card private-confirm-card">
          <span className="session-emblem">✦</span>
          <span className="eyebrow">{copy.players} · {activeState!.roleIndex + 1}/{players.length}</span>
          <h2>{players[activeState!.roleIndex]?.name}</h2>
          <p>{copy.revealConfirmDescription}</p>
          <button type="button" className="primary-button" onClick={() => dispatch({ type: 'confirm-role' })}>{copy.revealConfirmAction}</button>
        </div>
      )}

      {phase === 'role-card' && view?.privateRole && (
        <div className="session-card private-card">
          <span className="eyebrow">{copy.players} · {activeState!.roleIndex + 1}</span>
          <h2>{players[activeState!.roleIndex]?.name}</h2>
          <div className={'role-badge ' + (isMafiaRole(view.privateRole) ? 'role-mafia ' : '') + 'role-' + view.privateRole}>{roleText[language][view.privateRole]}</div>
          {isMafiaRole(view.privateRole) && (
            <p>{view.privateMafiaTeammateIds.length
              ? mafiaSessionCopy[language].mafiaTeam(view.privateMafiaTeammateIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ' · '))
              : mafiaSessionCopy[language].onlyMafiaMember}</p>
          )}
          <p>{roleInstructions[language][view.privateRole]}</p>
          <p>{copy.private}</p>
          <small className="private-card-auto-hide">{copy.privateCardAutoHideHint}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-role-card' })}>
            {activeState!.roleIndex === players.length - 1 ? copy.continue : copy.next} <span>↗</span>
          </button>
        </div>
      )}

      {phase === 'night-intro' && (
        <div className="session-card">
          <span className="eyebrow">{copy.night} · {activeState?.round ?? 1}</span>
          <h2>{copy.night}</h2>
          <p>{setupCopy.nightScript}</p>
          {activeState?.nightKillerId && roleFor(activeState.nightKillerId) === 'silencer-mafia' && <div className="session-note silence-notice">{setupCopy.silencerFallback}</div>}
          <button className="primary-button" onClick={beginNight}>{copy.continue} <span>↗</span></button>
        </div>
      )}

      {phase === 'mafia-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{copy.night} · {roleText[language][roleFor(activeState?.nightKillerId ?? '')]}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(activeState?.nightKillerId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'mafia-action' && (
        <div className="session-card">
          <span className="eyebrow">{roleText[language][roleFor(activeState?.nightKillerId ?? '')]}</span>
          <h2>{actionPlayerName(activeState?.nightKillerId)}</h2>
          <p>{roleInstructions[language][roleFor(activeState?.nightKillerId ?? '')]}</p>
          <div className="choice-list">
            {nightTargetList().map(player => (
              <button key={player.id} className={mafiaTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setMafiaTarget(player.id)}>
                <span>{player.name}</span><i>{mafiaTarget === player.id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button className="primary-button" disabled={!mafiaTarget} onClick={chooseMafiaTarget}>{copy.submit}</button>
        </div>
      )}

      {phase === 'silencer-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{roleText[language]['silencer-mafia']}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentSilencerId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'silencer-action' && (
        <div className="session-card">
          <span className="eyebrow">{roleText[language]['silencer-mafia']} · {activeState!.silencerIndex + 1}/{getLivingRoleIds(assignments, aliveIds, 'silencer-mafia').length}</span>
          <h2>{actionPlayerName(currentSilencerId)}</h2>
          <p>{roleInstructions[language]['silencer-mafia']}</p>
          <div className="choice-list">
            {(view?.availableTargetIds ?? []).map(id => (
              <button key={id} className={silencerTarget === id ? 'choice selected' : 'choice'} onClick={() => setSilencerTarget(id)}>
                <span>{actionPlayerName(id)}</span><i>{silencerTarget === id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button className="primary-button" disabled={!silencerTarget} onClick={chooseSilencerTarget}>{copy.submit}</button>
        </div>
      )}

      {phase === 'doctor-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{copy.doctor} · {activeState!.doctorIndex + 1}/{getLivingRoleIds(assignments, aliveIds, 'doctor').length}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentDoctorId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'doctor-action' && (
        <div className="session-card">
          <span className="eyebrow">{copy.doctor} · {activeState!.doctorIndex + 1}/{getLivingRoleIds(assignments, aliveIds, 'doctor').length}</span>
          <h2>{actionPlayerName(currentDoctorId)}</h2>
          <p>{roleInstructions[language].doctor}</p>
          <div className="choice-list">
            {(view?.availableTargetIds ?? []).map(id => (
              <button key={id} className={doctorTarget === id ? 'choice selected' : 'choice'} onClick={() => setDoctorTarget(id)}>
                <span>{actionPlayerName(id)}</span><i>{doctorTarget === id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button className="primary-button" disabled={!doctorTarget} onClick={submitDoctorTarget}>{copy.continue}</button>
        </div>
      )}

      {phase === 'detective-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{copy.detective} · {activeState!.detectiveIndex + 1}/{getLivingRoleIds(assignments, aliveIds, 'detective').length}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentDetectiveId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'detective-action' && (
        <div className="session-card">
          <span className="eyebrow">{copy.detective} · {activeState!.detectiveIndex + 1}/{getLivingRoleIds(assignments, aliveIds, 'detective').length}</span>
          <h2>{actionPlayerName(currentDetectiveId)}</h2>
          <p>{roleInstructions[language].detective}</p>
          <div className="choice-list">
            {(view?.availableTargetIds ?? []).map(id => (
              <button key={id} className={detectiveTarget === id ? 'choice selected' : 'choice'} onClick={() => setDetectiveTarget(id)}>
                <span>{actionPlayerName(id)}</span><i>{detectiveTarget === id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button className="primary-button" disabled={!detectiveTarget} onClick={chooseDetectiveTarget}>{copy.investigated}</button>
        </div>
      )}

      {phase === 'detective-result' && activeState?.detectiveTargetId && (
        <div className="session-card">
          <span className="eyebrow">{copy.detective} · {activeState.detectiveIndex + 1}/{getLivingRoleIds(assignments, aliveIds, 'detective').length}</span>
          <h2>{actionPlayerName(activeState.detectiveTargetId)}</h2>
          <div className="private-content">{view?.privateInvestigationRole ? roleText[language][view.privateInvestigationRole] : ''}</div>
          <p>{copy.private}</p>
          <button className="primary-button" onClick={closeInvestigation}>{copy.continue}</button>
        </div>
      )}

      {phase === 'day-report' && (
        <div className="session-card">
          <span className="eyebrow">{copy.day} · {activeState?.round ?? 1}</span>
          <h2>{dayReportText()}</h2>
          <p>{copy.day}</p>
          {currentSilenceNotice && <div className="session-note silence-notice">{currentSilenceNotice}</div>}
          <div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-day-report' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'day-discussion' && (
        <div className="session-card">
          <span className="eyebrow">{copy.day} · {activeState?.round ?? 1}</span>
          <h2>{copy.vote}</h2>
          <p>{mafiaSessionCopy[language].dayDiscussionPrompt}</p>
          {currentSilenceNotice && <div className="session-note silence-notice">{currentSilenceNotice}</div>}
          <button className="primary-button" onClick={startVote}>{copy.vote} <span>↗</span></button>
        </div>
      )}

      {phase === 'boss-revenge-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{roleText[language]['mafia-boss']} · {copy.result}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentElimination?.playerId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'boss-revenge-action' && (
        <div className="session-card">
          <span className="eyebrow">{roleText[language]['mafia-boss']}</span>
          <h2>{actionPlayerName(currentElimination?.playerId)}</h2>
          <p>{setupCopy.bossRevengePrompt}</p>
          <div className="choice-list">
            {(view?.availableTargetIds ?? []).map(id => (
              <button key={id} type="button" className={eliminationTarget === id ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget(id)}>
                <span>{actionPlayerName(id)}</span><i>{eliminationTarget === id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button type="button" className="primary-button" disabled={!eliminationTarget} onClick={() => resolvePendingElimination(eliminationTarget)}>{copy.submit}</button>
        </div>
      )}

      {phase === 'good-boy-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{roleText[language]['good-boy']} · {copy.result}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentElimination?.playerId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'good-boy-action' && (
        <div className="session-card">
          <span className="eyebrow">{roleText[language]['good-boy']}</span>
          <h2>{actionPlayerName(currentElimination?.playerId)}</h2>
          <p>{setupCopy.goodBoyPrompt}</p>
          <div className="choice-list">
            {(view?.availableTargetIds ?? []).filter(id => id !== NO_ELIMINATION_TARGET).map(id => (
              <button key={id} type="button" className={eliminationTarget === id ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget(id)}>
                <span>{actionPlayerName(id)}</span><i>{eliminationTarget === id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button type="button" className={eliminationTarget === '' ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget('')}>{setupCopy.goodBoyNobody}</button>
          <button type="button" className="primary-button" onClick={() => resolvePendingElimination(eliminationTarget || null)}>{copy.submit}</button>
        </div>
      )}

      {phase === 'sniper-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{roleText[language].sniper} · {activeState!.sniperIndex + 1}/{activeState!.sniperIdsForNight.length}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentSniperId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'sniper-action' && (
        <div className="session-card">
          <span className="eyebrow">{roleText[language].sniper} · {activeState!.sniperIndex + 1}/{activeState!.sniperIdsForNight.length}</span>
          <h2>{actionPlayerName(currentSniperId)}</h2>
          <p>{roleInstructions[language].sniper}</p>
          <div className="choice-list">
            {(view?.availableTargetIds ?? []).map(id => (
              <button key={id} className={sniperTarget === id ? 'choice selected' : 'choice'} onClick={() => setSniperTarget(id)}>
                <span>{actionPlayerName(id)}</span><i>{sniperTarget === id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button className="primary-button" disabled={!sniperTarget} onClick={submitSniperShot}>{copy.submit}</button>
          <button type="button" className="text-button" onClick={skipSniperShot}>{setupCopy.sniperSkip}</button>
        </div>
      )}

      {phase === 'leader-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{roleText[language]['good-leader']}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{actionPlayerName(currentActorPlayerId)}</strong>
          <small>{copy.private}</small>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'leader-reveal' && (
        <div className="session-card">
          <span className="eyebrow">{roleText[language]['good-leader']}</span>
          <h2>{actionPlayerName(currentActorPlayerId)}</h2>
          <p>{setupCopy.goodLeaderPrompt}</p>
          <button className="primary-button" onClick={() => dispatch({ type: 'resolve-good-leader', reveal: true })}>{setupCopy.goodLeaderReveal}</button>
          <button type="button" className="text-button" onClick={() => dispatch({ type: 'resolve-good-leader', reveal: false })}>{setupCopy.goodLeaderKeepSecret}</button>
        </div>
      )}

      {phase === 'vote-handoff' && (
        <div className="session-card handoff-card">
          <span className="eyebrow">{copy.vote}</span>
          <p>{copy.pass}</p>
          <strong className="handoff-player">{currentVoter?.name}</strong>
          <small>{copy.private}</small>
          {currentVoter && activeState?.silencedForDayIds.includes(currentVoter.id) && <div className="session-note silence-notice">{mafiaSessionCopy[language].silencedVoteHandoff}</div>}
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-handoff' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'vote' && (
        <div className="session-card">
          <span className="eyebrow">{copy.vote}</span>
          <h2>{currentVoter?.name}</h2>
          {currentVoter && activeState?.silencedForDayIds.includes(currentVoter.id) && <div className="session-note silence-notice">{mafiaSessionCopy[language].silencedVoteHint}</div>}
          {view?.canDeclareGoodLeaderAloud && (
            <div className="session-note good-leader-private-choice">
              <p>{setupCopy.goodLeaderPrompt}</p>
              <div className="choice-list">
                <button type="button" className={goodLeaderDeclaredAloud ? 'choice selected' : 'choice'} onClick={() => setGoodLeaderDeclaredAloud(true)}>{setupCopy.goodLeaderReveal}</button>
                <button type="button" className={!goodLeaderDeclaredAloud ? 'choice selected' : 'choice'} onClick={() => setGoodLeaderDeclaredAloud(false)}>{setupCopy.goodLeaderKeepSecret}</button>
              </div>
            </div>
          )}
          <div className="choice-list">
            {activePlayers.filter(player => player.id !== currentActorPlayerId).map(player => (
              <button key={player.id} className={voteTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(player.id)}>
                <span>{player.name}</span><i>{voteTarget === player.id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
          <button type="button" className={voteTarget === NO_ELIMINATION_TARGET ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(NO_ELIMINATION_TARGET)}>{setupCopy.noElimination}</button>
          <button className="primary-button" disabled={!voteTarget} onClick={castVote}>{copy.submit}</button>
        </div>
      )}

      {phase === 'moderator-return' && (
        <div className="session-card moderator-return-card">
          <span className="eyebrow">{setupCopy.moderatorTitle}</span>
          <h2>{setupCopy.moderatorReturnPrompt}</h2>
          <p>{copy.private}</p>
          <button className="primary-button" disabled={!view?.canCompleteModeratorReturn} onClick={() => dispatch({ type: 'complete-moderator-return' })}>{copy.continue}</button>
        </div>
      )}

      {phase === 'vote-result' && (
        <div className="session-card">
          <span className="eyebrow">{copy.vote} · {activeState?.round ?? 1}</span>
          <h2>{voteResultText()}</h2>
          <p>{copy.day}</p>
          <div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div>
          <button className="primary-button" onClick={() => dispatch({ type: 'advance-vote-result' })}>{copy.night} <span>↗</span></button>
        </div>
      )}

      {phase === 'result' && activeState && view && (
        <div className="session-card result-card">
          <span className="result-spark">✦</span>
          <span className="eyebrow">{copy.result}</span>
          <h2>{view.winner === 'mafia' ? copy.mafia : copy.citizen}</h2>
          <p>{view.winner === 'mafia' ? mafiaSessionCopy[language].mafiaWon : mafiaSessionCopy[language].townWon}</p>
          <div className="result-list">
            {players.map(player => {
              const assignment = view.publicRoleAssignments?.find(item => item.playerId === player.id);
              return <div key={player.id}><span>{player.name}</span><strong>{assignment ? roleText[language][assignment.role] : roleText[language][roleFor(player.id)]}</strong></div>;
            })}
          </div>
          {tournament.length > 0 && (
            <div className="result-list tournament-result-list">
              {tournament.slice(0, 5).map((entry, index) => <div key={entry.playerName}><span>{index + 1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}
            </div>
          )}
          <RoundCompletionActions
            language={language}
            onRepeatGame={resetMatch}
            onChangeGame={onExit}
            onRestartNight={() => { if (onResetTournament()) onExit(); }}
          />
        </div>
      )}

      {error && phase !== 'intro' && <p className="validation-message" role="alert">{error}</p>}
      {!activeState && legacyPhase !== 'intro' && legacyRestore && !legacyRestore.ok && (
        <div className="session-card">
          <h2>{copy.result}</h2>
          <p>{legacyRestore.error.message}</p>
          <button className="primary-button" onClick={resetMatch}>{copy.start}</button>
        </div>
      )}
      <footer className="session-footer">
        <span>{copy.players}: {activePlayers.length}/{players.length}</span>
        <span>{copy.round} {activeState?.round ?? 1}</span>
      </footer>
    </section>
  );
}
