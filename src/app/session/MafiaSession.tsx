import { useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import {
  assignMafiaRoles,
  defaultMafiaRoleCounts,
  determineMafiaWinner,
  getLivingRoleIds,
  getNightKillerId,
  getAvailableSniperIds,
  getMafiaEliminationAbility,
  resolveBossRevengeTarget,
  resolveGoodBoyChoice,
  getTownVoteWeight,
  NO_ELIMINATION_TARGET,
  isMafiaRole,
  resolveMafiaActionTarget,
  resolveSilencerTarget,
  resolveNight,
  resolveSniperShot,
  resolveTownVote,
  validateMafiaRoleCounts,
  type MafiaRole,
  type MafiaRoleCounts,
  type MafiaEliminationAbility,
} from '@/games/mafia/rules';
import { messages } from '@/i18n/messages';
import { mafiaSessionCopy, modeCopy, roleInstructions, roleText } from '@/i18n/mafia';
import { formatNumber } from '@/i18n/format';
import { FableTopBar } from '@/app/components/FableTopBar';
import { GameHero } from '@/app/components/GameHero';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

type Phase =
  | 'intro' | 'role-handoff' | 'role-card' | 'moderator-setup' | 'night-intro'
  | 'mafia-handoff' | 'mafia-action'
  | 'silencer-handoff' | 'silencer-action'
  | 'doctor-handoff' | 'doctor-action'
  | 'detective-handoff' | 'detective-action' | 'detective-result'
  | 'sniper-handoff' | 'sniper-action' | 'leader-handoff' | 'leader-reveal'
  | 'boss-revenge-handoff' | 'boss-revenge-action' | 'good-boy-handoff' | 'good-boy-action'
  | 'day-report' | 'day-discussion' | 'vote-handoff' | 'vote' | 'vote-result' | 'result';
type ModeratorMode = 'pass' | 'external';
type RoleCountKey = keyof MafiaRoleCounts;

interface Props {
  readonly game: GameDefinition;
  readonly players: readonly Player[];
  readonly language: Language;
  readonly onExit: () => void;
  readonly onAward: (playerName: string, points: number, gameId: GameDefinition['id']) => void;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onResetTournament: () => boolean;
}

function moderatorPrompt(language: Language, phase: Phase, fallback: string): string {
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

export function MafiaSession({ game, players, language, onExit, onAward, tournament, onResetTournament }: Props): JSX.Element {
  const copy = messages[language];
  const setupCopy = modeCopy[language];
  const [matchNumber, setMatchNumber] = useState(0);
  const [roleCounts, setRoleCounts] = useState<MafiaRoleCounts>(() => defaultMafiaRoleCounts(players.length));
  const [moderatorMode, setModeratorMode] = useState<ModeratorMode>('pass');
  const roles = useMemo(() => assignMafiaRoles(players, Math.random, roleCounts), [players, matchNumber, roleCounts]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [roleIndex, setRoleIndex] = useState(0);
  const [alive, setAlive] = useState<readonly string[]>(players.map(player => player.id));
  const [mafiaTarget, setMafiaTarget] = useState('');
  const [silencerTarget, setSilencerTarget] = useState('');
  const [silencedTargets, setSilencedTargets] = useState<readonly string[]>([]);
  const [silencerIndex, setSilencerIndex] = useState(0);
  const [doctorTargets, setDoctorTargets] = useState<readonly string[]>([]);
  const [doctorIndex, setDoctorIndex] = useState(0);
  const [detectiveTarget, setDetectiveTarget] = useState('');
  const [detectiveIndex, setDetectiveIndex] = useState(0);
  const [investigationLog, setInvestigationLog] = useState<readonly { detectiveId: string; targetId: string }[]>([]);
  const [sniperTarget, setSniperTarget] = useState('');
  const [sniperShots, setSniperShots] = useState<readonly { sniperId: string; targetId: string }[]>([]);
  const [sniperUsedIds, setSniperUsedIds] = useState<readonly string[]>([]);
  const [snipersForNight, setSnipersForNight] = useState<readonly string[]>([]);
  const [sniperIndex, setSniperIndex] = useState(0);
  const [revealedGoodLeaderIds, setRevealedGoodLeaderIds] = useState<readonly string[]>([]);
  const [leaderPromptIds, setLeaderPromptIds] = useState<readonly string[]>([]);
  const [leaderPromptIndex, setLeaderPromptIndex] = useState(0);
  const [pendingLeaderVote, setPendingLeaderVote] = useState<{ voterIds: readonly string[]; targetIds: readonly string[] } | null>(null);
  const [pendingEliminations, setPendingEliminations] = useState<readonly { playerId: string; ability: MafiaEliminationAbility }[]>([]);
  const [eliminationTarget, setEliminationTarget] = useState('');
  const [eliminationMessage, setEliminationMessage] = useState('');
  const [eliminationContinuation, setEliminationContinuation] = useState<'day-report' | 'vote-result'>('day-report');
  const [dayResult, setDayResult] = useState('');
  const [winner, setWinner] = useState<'mafia' | 'town' | null>(null);
  const [voterIndex, setVoterIndex] = useState(0);
  const [voteTarget, setVoteTarget] = useState('');
  const [votes, setVotes] = useState<readonly string[]>([]);
  const [voteVoters, setVoteVoters] = useState<readonly string[]>([]);
  const [round, setRound] = useState(1);
  const tournamentAwarded = useRef(false);
  const actionClaims = useRef(new Set<string>());
  const claimAction = (action: string, index = 0): boolean => {
    const key = `${matchNumber}:${round}:${action}:${index}`;
    if (actionClaims.current.has(key)) return false;
    actionClaims.current.add(key);
    return true;
  };
  const lastVoteSubmittedBy = useRef<string | null>(null);

  const roleFor = (id: string): MafiaRole => roles.find(item => item.playerId === id)?.role ?? 'citizen';
  const mafiaAssignments = roles.filter(item => isMafiaRole(item.role));
  const livingMafiaIds = mafiaAssignments.filter(item => alive.includes(item.playerId)).map(item => item.playerId);
  const nightKillerId = getNightKillerId(roles, alive, round);
  const livingSilencers = getLivingRoleIds(roles, alive, 'silencer-mafia');
  const doctors = getLivingRoleIds(roles, alive, 'doctor');
  const detectives = getLivingRoleIds(roles, alive, 'detective');
  const currentSilencerId = livingSilencers[silencerIndex] ?? null;
  const currentDoctorId = doctors[doctorIndex] ?? null;
  const currentDetectiveId = detectives[detectiveIndex] ?? null;
  const currentSniperId = snipersForNight[sniperIndex] ?? null;
  const eligibleVoterIds = alive.filter(id => roleFor(id) === 'citizen' || roleFor(id) === 'good-leader');
  const currentRole = roleFor(players[roleIndex]?.id ?? '');
  const currentVoter = players.find(player => player.id === eligibleVoterIds[voterIndex]);
  const currentElimination = pendingEliminations[0] ?? null;
  const activePlayers = players.filter(player => alive.includes(player.id));
  const silencedPlayers = activePlayers.filter(player => silencedTargets.includes(player.id));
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

  const changeRoleCount = (key: RoleCountKey, delta: number) => {
    const next = { ...roleCounts, [key]: roleCounts[key] + delta };
    try {
      validateMafiaRoleCounts(players.length, next);
      setRoleCounts(next);
    } catch {
      return;
    }
  };

  const phaseForAction = (handoff: Phase, action: Phase): Phase => moderatorMode === 'pass' ? handoff : action;
  const actionPlayerName = (id: string | null) => players.find(player => player.id === id)?.name ?? '';
  const voteTargetName = (id: string) => id === NO_ELIMINATION_TARGET ? setupCopy.noElimination : actionPlayerName(id);
  const currentSilenceNotice = silencedPlayers.length
    ? mafiaSessionCopy[language].silencedTodayPrefix + silencedPlayers.map(player => player.name).join(language === 'ar' ? '، ' : ', ')
    : '';

  const awardMafiaWinner = (side: 'mafia' | 'town', survivors: readonly string[]) => {
    if (tournamentAwarded.current) return;
    tournamentAwarded.current = true;
    players
      .filter(player => survivors.includes(player.id) && (side === 'mafia' ? isMafiaRole(roleFor(player.id)) : !isMafiaRole(roleFor(player.id))))
      .forEach(player => onAward(player.name, 3, 'mafia'));
  };

  const finishAfterEliminationAbilities = (
    survivors: readonly string[],
    message: string,
    continuation: 'day-report' | 'vote-result',
  ) => {
    setAlive(survivors);
    setDayResult(message);
    const outcome = determineMafiaWinner(roles, survivors);
    if (outcome) {
      setWinner(outcome);
      awardMafiaWinner(outcome, survivors);
      setPhase('result');
    } else {
      setPhase(continuation);
    }
  };

  const beginEliminationResolution = (
    survivors: readonly string[],
    eliminatedIds: readonly string[],
    message: string,
    continuation: 'day-report' | 'vote-result',
  ) => {
    setAlive(survivors);
    setEliminationMessage(message);
    setEliminationContinuation(continuation);
    setEliminationTarget('');
    const queue = eliminatedIds.flatMap(playerId => {
      const ability = getMafiaEliminationAbility(roleFor(playerId));
      return ability ? [{ playerId, ability }] : [];
    });
    setPendingEliminations(queue);
    if (queue.length) {
      const first = queue[0]!;
      const handoff: Phase = first.ability === 'boss-revenge' ? 'boss-revenge-handoff' : 'good-boy-handoff';
      const action: Phase = first.ability === 'boss-revenge' ? 'boss-revenge-action' : 'good-boy-action';
      setPhase(phaseForAction(handoff, action));
    } else {
      finishAfterEliminationAbilities(survivors, message, continuation);
    }
  };

  const resolvePendingElimination = (targetId: string | null) => {
    const current = pendingEliminations[0];
    if (!current) return;
    const ownerIndex = players.findIndex(player => player.id === current.playerId);
    if (ownerIndex < 0 || !claimAction('elimination-' + current.ability, ownerIndex)) return;

    const resolvedTarget = current.ability === 'boss-revenge'
      ? resolveBossRevengeTarget(current.playerId, targetId ?? '', alive, livingMafiaIds)
      : resolveGoodBoyChoice(current.playerId, targetId, alive);
    const survivors = resolvedTarget ? alive.filter(id => id !== resolvedTarget) : alive;
    const nextMessage = resolvedTarget
      ? [eliminationMessage, actionPlayerName(resolvedTarget) + ' · ' + copy.eliminated + ' · ' + roleText[language][roleFor(resolvedTarget)]].filter(Boolean).join(' · ')
      : eliminationMessage;
    const remaining = [...pendingEliminations.slice(1)];
    if (resolvedTarget) {
      const chainedAbility = getMafiaEliminationAbility(roleFor(resolvedTarget));
      if (chainedAbility) remaining.push({ playerId: resolvedTarget, ability: chainedAbility });
    }

    setAlive(survivors);
    setEliminationMessage(nextMessage);
    setEliminationTarget('');
    setPendingEliminations(remaining);
    if (remaining.length) {
      const next = remaining[0]!;
      const handoff: Phase = next.ability === 'boss-revenge' ? 'boss-revenge-handoff' : 'good-boy-handoff';
      const action: Phase = next.ability === 'boss-revenge' ? 'boss-revenge-action' : 'good-boy-action';
      setPhase(phaseForAction(handoff, action));
      return;
    }
    setPendingEliminations([]);
    finishAfterEliminationAbilities(survivors, nextMessage, eliminationContinuation);
  };

  const resetMatch = () => {
    actionClaims.current.clear();
    tournamentAwarded.current = false;
    setMatchNumber(value => value + 1);
    setPhase('intro');
    setRoleIndex(0);
    setAlive(players.map(player => player.id));
    setMafiaTarget('');
    setSilencerTarget('');
    setSilencedTargets([]);
    setSilencerIndex(0);
    setDoctorTargets([]);
    setDoctorIndex(0);
    setDetectiveTarget('');
    setDetectiveIndex(0);
    setInvestigationLog([]);
    setSniperTarget('');
    setSniperShots([]);
    setSniperUsedIds([]);
    setSnipersForNight([]);
    setSniperIndex(0);
    setRevealedGoodLeaderIds([]);
    setLeaderPromptIds([]);
    setLeaderPromptIndex(0);
    setPendingLeaderVote(null);
    setPendingEliminations([]);
    setEliminationTarget('');
    setEliminationMessage('');
    setEliminationContinuation('day-report');
    setDayResult('');
    setWinner(null);
    setVoterIndex(0);
    setVoteTarget('');
    setVotes([]);
    setVoteVoters([]);
    setRound(1);
  };

  const startRoles = () => {
    setRoleIndex(0);
    setPhase(moderatorMode === 'pass' ? 'role-handoff' : 'moderator-setup');
  };

  const revealRole = () => setPhase('role-card');

  const nextRole = () => {
    if (roleIndex < players.length - 1) {
      setRoleIndex(index => index + 1);
      setPhase('role-handoff');
    } else {
      setPhase('night-intro');
    }
  };

  const finishNight = (
    killTarget: string | null = mafiaTarget || null,
    silencedForDay: readonly string[] = silencedTargets,
    shots: readonly { sniperId: string; targetId: string }[] = sniperShots,
  ) => {
    const outcome = resolveNight(killTarget, doctorTargets, alive);
    const eliminated = new Set<string>(outcome.eliminatedPlayerId ? [outcome.eliminatedPlayerId] : []);
    for (const shot of shots) {
      for (const id of resolveSniperShot(shot.sniperId, shot.targetId, roles, alive, doctorTargets)) eliminated.add(id);
    }
    const nextAlive = alive.filter(id => !eliminated.has(id));
    const removedPlayers = alive.filter(id => eliminated.has(id));
    const killedText = removedPlayers.length
      ? removedPlayers.map(id => `${actionPlayerName(id)} · ${copy.eliminated} · ${roleText[language][roleFor(id)]}`).join(' | ')
      : killTarget && outcome.saved
        ? copy.saved
        : mafiaSessionCopy[language].noKillTonight;
    const activeSilenced = silencedForDay.filter(id => nextAlive.includes(id));
    const silenceText = activeSilenced.length
      ? mafiaSessionCopy[language].silencedPrefix + activeSilenced.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')
      : '';
    beginEliminationResolution(nextAlive, removedPlayers, [killedText, silenceText].filter(Boolean).join(' · '), 'day-report');
  };

  const startDetectives = (silencedForDay: readonly string[] = silencedTargets) => {
    setDetectiveIndex(0);
    setDetectiveTarget('');
    if (detectives.length) setPhase(phaseForAction('detective-handoff', 'detective-action'));
    else startSnipers(silencedForDay);
  };

  const startDoctors = (silencedForDay: readonly string[] = silencedTargets) => {
    setDoctorIndex(0);
    setDoctorTargets([]);
    if (doctors.length) setPhase(phaseForAction('doctor-handoff', 'doctor-action'));
    else startDetectives(silencedForDay);
  };

  const startSilencers = (silencedForDay: readonly string[] = silencedTargets) => {
    setSilencerIndex(0);
    setSilencerTarget('');
    if (livingSilencers.length) setPhase(phaseForAction('silencer-handoff', 'silencer-action'));
    else startDoctors(silencedForDay);
  };

  const chooseMafiaTarget = () => {
    if (!mafiaTarget || !nightKillerId || !claimAction('mafia-kill')) return;
    resolveMafiaActionTarget(mafiaTarget, alive, livingMafiaIds);
    setSilencedTargets([]);
    startSilencers([]);
  };

  const chooseSilencerTarget = () => {
    if (!silencerTarget || !currentSilencerId || !claimAction('silencer', silencerIndex)) return;
    const target = resolveSilencerTarget(silencerTarget, silencedTargets, alive, livingMafiaIds);
    const nextTargets = [...silencedTargets, target];
    setSilencedTargets(nextTargets);
    setSilencerTarget('');
    if (silencerIndex < livingSilencers.length - 1) {
      setSilencerIndex(index => index + 1);
      setPhase(phaseForAction('silencer-handoff', 'silencer-action'));
    } else {
      startDoctors(nextTargets);
    }
  };

  const submitDoctorTarget = () => {
    if (!doctorTargets[doctorIndex] || !currentDoctorId || !claimAction('doctor', doctorIndex)) return;
    if (doctorIndex < doctors.length - 1) {
      setDoctorIndex(index => index + 1);
      setPhase(phaseForAction('doctor-handoff', 'doctor-action'));
    } else {
      startDetectives();
    }
  };

  const chooseDetectiveTarget = () => {
    if (!detectiveTarget || !currentDetectiveId) return;
    setPhase('detective-result');
  };

  const closeInvestigation = () => {
    if (!claimAction('detective', detectiveIndex)) return;
    if (currentDetectiveId && detectiveTarget) setInvestigationLog(current => [...current, { detectiveId: currentDetectiveId, targetId: detectiveTarget }]);
    if (detectiveIndex < detectives.length - 1) {
      setDetectiveIndex(index => index + 1);
      setDetectiveTarget('');
      setPhase(phaseForAction('detective-handoff', 'detective-action'));
    } else {
      setDetectiveTarget('');
      startSnipers();
    }
  };

  const beginNight = () => {
    setMafiaTarget('');
    setSilencerTarget('');
    setSilencedTargets([]);
    setSilencerIndex(0);
    setDoctorTargets([]);
    setDoctorIndex(0);
    setDetectiveTarget('');
    setDetectiveIndex(0);
    setInvestigationLog([]);
    setSniperTarget('');
    setSniperShots([]);
    setSniperIndex(0);
    setVotes([]);
    setVoteVoters([]);
    if (nightKillerId) setPhase(phaseForAction('mafia-handoff', 'mafia-action'));
    else startSilencers([]);
  };

  const startSnipers = (silencedForDay: readonly string[] = silencedTargets) => {
    const available = getAvailableSniperIds(roles, alive, sniperUsedIds);
    setSnipersForNight(available);
    setSniperIndex(0);
    setSniperTarget('');
    if (available.length) setPhase(phaseForAction('sniper-handoff', 'sniper-action'));
    else finishNight(mafiaTarget || null, silencedForDay, sniperShots);
  };

  const submitSniperShot = () => {
    if (!currentSniperId || !sniperTarget || sniperUsedIds.includes(currentSniperId) || !claimAction('sniper', sniperIndex)) return;
    const next = [...sniperShots, { sniperId: currentSniperId, targetId: sniperTarget }];
    setSniperShots(next);
    setSniperUsedIds(current => current.includes(currentSniperId) ? current : [...current, currentSniperId]);
    setSniperTarget('');
    if (sniperIndex < snipersForNight.length - 1) {
      setSniperIndex(index => index + 1);
      setPhase(phaseForAction('sniper-handoff', 'sniper-action'));
    } else finishNight(mafiaTarget || null, silencedTargets, next);
  };

  const skipSniperShot = () => {
    if (!currentSniperId || !claimAction('sniper', sniperIndex)) return;
    // Skipping a shot leaves this Sniper's one bullet unused for a later night.
    if (sniperIndex < snipersForNight.length - 1) {
      setSniperIndex(index => index + 1);
      setPhase(phaseForAction('sniper-handoff', 'sniper-action'));
    } else finishNight(mafiaTarget || null, silencedTargets, sniperShots);
  };

  const finishDayVote = (
    voters: readonly string[],
    targets: readonly string[],
    revealedIds: readonly string[],
  ) => {
    const weights = voters.map(id => getTownVoteWeight(roleFor(id), revealedIds.includes(id)));
    const result = resolveTownVote(voters, targets, alive, eligibleVoterIds, weights);
    const removed = result.winner;
    const nextAlive = removed ? alive.filter(id => id !== removed) : alive;
    const text = result.noElimination
      ? setupCopy.noElimination
      : removed
        ? `${actionPlayerName(removed)} · ${copy.eliminated} · ${roleText[language][roleFor(removed)]}`
        : copy.tie;
    beginEliminationResolution(nextAlive, removed ? [removed] : [], text, 'vote-result');
  };

  const startVote = () => {
    lastVoteSubmittedBy.current = null;
    setVotes([]);
    setVoteVoters([]);
    setVoterIndex(0);
    setVoteTarget('');
    setLeaderPromptIds([]);
    setLeaderPromptIndex(0);
    setPendingLeaderVote(null);
    if (eligibleVoterIds.length) setPhase(phaseForAction('vote-handoff', 'vote'));
    else {
      setDayResult(setupCopy.noElimination);
      setPhase('vote-result');
    }
  };

  const castVote = () => {
    const voterId = eligibleVoterIds[voterIndex];
    if (!voteTarget || !voterId || lastVoteSubmittedBy.current === voterId) return;
    lastVoteSubmittedBy.current = voterId;
    const nextTargets = [...votes, voteTarget];
    const nextVoters = [...voteVoters, voterId];
    setVotes(nextTargets);
    setVoteVoters(nextVoters);
    setVoteTarget('');
    if (voterIndex < eligibleVoterIds.length - 1) {
      setVoterIndex(index => index + 1);
      setPhase(phaseForAction('vote-handoff', 'vote'));
      return;
    }

    const promptedLeaders = roles
      .filter(item => item.role === 'good-leader'
        && alive.includes(item.playerId)
        && nextTargets.includes(item.playerId)
        && !revealedGoodLeaderIds.includes(item.playerId))
      .map(item => item.playerId);
    if (promptedLeaders.length) {
      setLeaderPromptIds(promptedLeaders);
      setLeaderPromptIndex(0);
      setPendingLeaderVote({ voterIds: nextVoters, targetIds: nextTargets });
      setPhase(phaseForAction('leader-handoff', 'leader-reveal'));
    } else finishDayVote(nextVoters, nextTargets, revealedGoodLeaderIds);
  };

  const completeGoodLeaderPrompt = (reveal: boolean) => {
    if (!claimAction('leader-prompt', leaderPromptIndex)) return;
    const leaderId = leaderPromptIds[leaderPromptIndex];
    const nextRevealed = reveal && leaderId
      ? [...new Set([...revealedGoodLeaderIds, leaderId])]
      : revealedGoodLeaderIds;
    if (reveal) setRevealedGoodLeaderIds(nextRevealed);
    if (leaderPromptIndex < leaderPromptIds.length - 1) {
      setLeaderPromptIndex(index => index + 1);
      setPhase(phaseForAction('leader-handoff', 'leader-reveal'));
      return;
    }
    const ballot = pendingLeaderVote;
    setPendingLeaderVote(null);
    setLeaderPromptIds([]);
    if (ballot) finishDayVote(ballot.voterIds, ballot.targetIds, nextRevealed);
  };

  const nightTargetList = () => activePlayers.filter(player => !isMafiaRole(roleFor(player.id)));
  const stageLabel = phase === 'moderator-setup' ? setupCopy.title : phase === 'result' ? copy.result : phase === 'night-intro' || phase.startsWith('mafia') || phase.startsWith('silencer') || phase.startsWith('doctor') || phase.startsWith('detective') || phase.startsWith('sniper')
    ? copy.night
    : phase.startsWith('vote') || phase === 'day-discussion'
      ? copy.vote
      : copy.day;

  return (
    <section className="session-screen mafia-session" style={{ '--game-accent': game.accent } as CSSProperties}>
      <FableTopBar backLabel={copy.backGames} onBack={onExit} meta={formatNumber(language, round, 2)} />
      <GameHero
        gameId={game.id}
        accent={game.accent}
        eyebrow={mafiaSessionCopy[language].mafiaEyebrow}
        title={game.name[language]}
        variant="session"
      />

      {moderatorMode === 'external' && phase !== 'intro' && <aside className="moderator-console">
        <div className="moderator-console-heading"><span className="eyebrow">{setupCopy.moderatorTitle}</span><span className="moderator-console-stage">{stageLabel} · {round}</span></div>
        <p>{setupCopy.moderatorBody}</p>
        <div className="moderator-console-script">{moderatorPrompt(language, phase, setupCopy.moderatorBody)}</div>
        <div className="moderator-console-stats"><span>{setupCopy.alive}: {activePlayers.length}</span><span>{copy.mafia}: {livingMafiaIds.length}</span><span>{copy.out}: {players.length - activePlayers.length}</span></div>
        <div className="moderator-action-log">
          {mafiaTarget && <div><strong>{setupCopy.killTargetLabel}</strong><span>{actionPlayerName(mafiaTarget)}</span></div>}
          {silencedTargets.length > 0 && <div><strong>{setupCopy.silencedLabel}</strong><span>{silencedTargets.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>}
          {doctorTargets.length > 0 && <div><strong>{setupCopy.protectedLabel}</strong><span>{doctorTargets.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>}
          {(investigationLog.length > 0 || (detectiveTarget && currentDetectiveId)) && <div><strong>{setupCopy.investigationLabel}</strong><span>{[...investigationLog, ...(detectiveTarget && currentDetectiveId ? [{ detectiveId: currentDetectiveId, targetId: detectiveTarget }] : [])].map(item => actionPlayerName(item.detectiveId) + ' → ' + actionPlayerName(item.targetId) + ' (' + roleText[language][roleFor(item.targetId)] + ')').join(' · ')}</span></div>}
          {sniperShots.length > 0 && <div><strong>{roleText[language].sniper}</strong><span>{sniperShots.map(shot => actionPlayerName(shot.sniperId) + ' → ' + actionPlayerName(shot.targetId)).join(' · ')}</span></div>}
          {revealedGoodLeaderIds.length > 0 && <div><strong>{roleText[language]['good-leader']}</strong><span>{revealedGoodLeaderIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>}
          {votes.length > 0 && <div><strong>{setupCopy.voteLogLabel}</strong><span>{votes.map((targetId, index) => (players.find(player => player.id === voteVoters[index])?.name ?? '') + ' → ' + voteTargetName(targetId)).join(' · ')}</span></div>}
        </div>
        <div className="moderator-roster">{players.map(player => <div className={!alive.includes(player.id) ? 'moderator-player is-out' : 'moderator-player'} key={player.id}>
          <span><strong>{player.name}</strong><small>{roleText[language][roleFor(player.id)]}</small></span>
          <em>{alive.includes(player.id) ? setupCopy.alive : setupCopy.eliminated}</em>
        </div>)}</div>
      </aside>}

      {phase === 'moderator-setup' && <div className="session-card moderator-setup-card">
        <span className="session-emblem">♜</span>
        <span className="eyebrow">{setupCopy.moderatorTitle}</span>
        <h2>{setupCopy.title}</h2>
        <p>{mafiaSessionCopy[language].moderatorSetupReview}</p>
        <div className="session-note">{mafiaSessionCopy[language].moderatorOnly}</div>
        <button className="primary-button" onClick={() => setPhase('night-intro')}>{copy.continue} <span>↗</span></button>
      </div>}

      {phase === 'intro' && <div className="session-card session-intro">
        <span className="session-emblem">✦</span><span className="eyebrow">{copy.players} · {players.length}</span><h2>{game.name[language]}</h2><p>{game.description[language]}</p>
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
          ] as const).map(([key]) => <div className="mafia-count-row" key={key}>
            <span>{setupCopy.roles[key]}</span>
            <div className="mafia-count-control">
              <button type="button" onClick={() => changeRoleCount(key, -1)} disabled={roleCounts[key] === 0} aria-label={mafiaSessionCopy[language].decreaseRole(setupCopy.roles[key])}>−</button>
              <strong>{formatNumber(language, roleCounts[key])}</strong>
              <button type="button" onClick={() => changeRoleCount(key, 1)} disabled={!roleCountCanChange(key, 1)} aria-label={mafiaSessionCopy[language].increaseRole(setupCopy.roles[key])}>＋</button>
            </div>
          </div>)}
          <div className="mafia-count-row citizens"><span>{roleText[language].citizen}</span><strong>{formatNumber(language, citizenCount)}</strong></div>
          <p>{setupCopy.bossFixed}. {setupCopy.autoCitizens}</p>
          {!roleConfigurationValid && <p className="validation-message">{setupCopy.invalidRoles}</p>}
        </section>
        <GameRulesPanel gameId="mafia" language={language}/>
        <button className="primary-button" disabled={!roleConfigurationValid} onClick={startRoles}>{copy.start} <span>↗</span></button>
      </div>}

      {phase === 'role-handoff' && <div className="session-card handoff-card"><span className="step-label">{roleIndex + 1}/{players.length}</span><p>{copy.pass}</p><strong className="handoff-player">{players[roleIndex]?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={revealRole}>{copy.reveal} <span>↗</span></button></div>}

      {phase === 'role-card' && <div className="session-card private-card">
        <span className="eyebrow">{copy.players} · {roleIndex + 1}</span><h2>{players[roleIndex]?.name}</h2>
        <div className={`role-badge ${isMafiaRole(currentRole) ? 'role-mafia' : ''} role-${currentRole}`}>{roleText[language][currentRole]}</div>
        {isMafiaRole(currentRole) && <p>{(() => {
          const teammates = mafiaAssignments.filter(item => item.playerId !== players[roleIndex]?.id).map(item => actionPlayerName(item.playerId)).join(language === 'ar' ? '، ' : ' · ');
          if (!teammates) return mafiaSessionCopy[language].onlyMafiaMember;
          return mafiaSessionCopy[language].mafiaTeam(teammates);
        })()}</p>}
        <p>{roleInstructions[language][currentRole]}</p><p>{copy.private}</p>
        <button className="primary-button" onClick={nextRole}>{roleIndex === players.length - 1 ? copy.continue : copy.next} <span>↗</span></button>
      </div>}

      {phase === 'night-intro' && <div className="session-card">
        <span className="eyebrow">{copy.night} · {round}</span><h2>{copy.night}</h2>
        <p>{setupCopy.nightScript}</p>
        {nightKillerId && roleFor(nightKillerId) === 'silencer-mafia' && <div className="session-note silence-notice">{setupCopy.silencerFallback}</div>}
        <button className="primary-button" onClick={beginNight}>{copy.continue} <span>↗</span></button>
      </div>}

      {phase === 'mafia-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.night} · {roleText[language][roleFor(nightKillerId ?? '')]}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(nightKillerId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('mafia-action')}>{copy.continue}</button>
      </div>}

      {phase === 'mafia-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language][roleFor(nightKillerId ?? '')]}</span><h2>{actionPlayerName(nightKillerId)}</h2>
        <p>{roleInstructions[language][roleFor(nightKillerId ?? '')]}</p>
        <div className="choice-list">{nightTargetList().map(player => <button key={player.id} className={mafiaTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setMafiaTarget(player.id)}><span>{player.name}</span><i>{mafiaTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!mafiaTarget} onClick={chooseMafiaTarget}>{copy.submit}</button>
      </div>}

      {phase === 'silencer-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['silencer-mafia']}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentSilencerId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('silencer-action')}>{copy.continue}</button>
      </div>}

      {phase === 'silencer-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['silencer-mafia']} · {silencerIndex + 1}/{livingSilencers.length}</span><h2>{actionPlayerName(currentSilencerId)}</h2>
        <p>{roleInstructions[language]['silencer-mafia']}</p>
        <div className="choice-list">{activePlayers.filter(player => !silencedTargets.includes(player.id)).map(player => <button key={player.id} className={silencerTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setSilencerTarget(player.id)}><span>{player.name}</span><i>{silencerTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!silencerTarget} onClick={chooseSilencerTarget}>{copy.submit}</button>
      </div>}

      {phase === 'doctor-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.doctor} · {doctorIndex + 1}/{doctors.length}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentDoctorId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('doctor-action')}>{copy.continue}</button>
      </div>}

      {phase === 'doctor-action' && <div className="session-card">
        <span className="eyebrow">{copy.doctor} · {doctorIndex + 1}/{doctors.length}</span><h2>{actionPlayerName(currentDoctorId)}</h2>
        <p>{roleInstructions[language].doctor}</p>
        <div className="choice-list">{activePlayers.map(player => <button key={player.id} className={doctorTargets[doctorIndex] === player.id ? 'choice selected' : 'choice'} onClick={() => setDoctorTargets(current => [...current.slice(0, doctorIndex), player.id])}><span>{player.name}</span><i>{doctorTargets[doctorIndex] === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!doctorTargets[doctorIndex]} onClick={submitDoctorTarget}>{copy.continue}</button>
      </div>}

      {phase === 'detective-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.detective} · {detectiveIndex + 1}/{detectives.length}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentDetectiveId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('detective-action')}>{copy.continue}</button>
      </div>}

      {phase === 'detective-action' && <div className="session-card">
        <span className="eyebrow">{copy.detective} · {detectiveIndex + 1}/{detectives.length}</span><h2>{actionPlayerName(currentDetectiveId)}</h2>
        <p>{roleInstructions[language].detective}</p>
        <div className="choice-list">{activePlayers.filter(player => player.id !== currentDetectiveId).map(player => <button key={player.id} className={detectiveTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setDetectiveTarget(player.id)}><span>{player.name}</span><i>{detectiveTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!detectiveTarget} onClick={chooseDetectiveTarget}>{copy.investigated}</button>
      </div>}

      {phase === 'detective-result' && detectiveTarget && <div className="session-card">
        <span className="eyebrow">{copy.detective} · {detectiveIndex + 1}/{detectives.length}</span><h2>{actionPlayerName(detectiveTarget)}</h2>
        <div className="private-content">{roleText[language][roleFor(detectiveTarget)]}</div><p>{copy.private}</p>
        <button className="primary-button" onClick={closeInvestigation}>{copy.continue}</button>
      </div>}

      {phase === 'day-report' && <div className="session-card">
        <span className="eyebrow">{copy.day} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p>
        {currentSilenceNotice && <div className="session-note silence-notice">{currentSilenceNotice}</div>}
        <div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div>
        <button className="primary-button" onClick={() => setPhase('day-discussion')}>{copy.continue}</button>
      </div>}

      {phase === 'day-discussion' && <div className="session-card">
        <span className="eyebrow">{copy.day} · {round}</span><h2>{copy.vote}</h2>
        <p>{mafiaSessionCopy[language].dayDiscussionPrompt}</p>
        {currentSilenceNotice && <div className="session-note silence-notice">{currentSilenceNotice}</div>}
        <button className="primary-button" onClick={startVote}>{copy.vote} <span>↗</span></button>
      </div>}

      {phase === 'boss-revenge-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['mafia-boss']} · {copy.result}</span>
        <p>{copy.pass}</p>
        <strong className="handoff-player">{actionPlayerName(currentElimination?.playerId ?? null)}</strong>
        <small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('boss-revenge-action')}>{copy.continue}</button>
      </div>}

      {phase === 'boss-revenge-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['mafia-boss']}</span>
        <h2>{actionPlayerName(currentElimination?.playerId ?? null)}</h2>
        <p>{setupCopy.bossRevengePrompt}</p>
        <div className="choice-list">
          {activePlayers.filter(player => !isMafiaRole(roleFor(player.id))).map(player => (
            <button key={player.id} type="button" className={eliminationTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget(player.id)}>
              <span>{player.name}</span><i>{eliminationTarget === player.id ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button type="button" className="primary-button" disabled={!eliminationTarget} onClick={() => resolvePendingElimination(eliminationTarget)}>{copy.submit}</button>
      </div>}

      {phase === 'good-boy-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['good-boy']} · {copy.result}</span>
        <p>{copy.pass}</p>
        <strong className="handoff-player">{actionPlayerName(currentElimination?.playerId ?? null)}</strong>
        <small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('good-boy-action')}>{copy.continue}</button>
      </div>}

      {phase === 'good-boy-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['good-boy']}</span>
        <h2>{actionPlayerName(currentElimination?.playerId ?? null)}</h2>
        <p>{setupCopy.goodBoyPrompt}</p>
        <div className="choice-list">
          {activePlayers.map(player => (
            <button key={player.id} type="button" className={eliminationTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget(player.id)}>
              <span>{player.name}</span><i>{eliminationTarget === player.id ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button type="button" className={eliminationTarget === '' ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget('')}>{setupCopy.goodBoyNobody}</button>
        <button type="button" className="primary-button" onClick={() => resolvePendingElimination(eliminationTarget || null)}>{copy.submit}</button>
      </div>}

      {phase === 'sniper-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language].sniper} · {sniperIndex + 1}/{snipersForNight.length}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentSniperId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('sniper-action')}>{copy.continue}</button>
      </div>}

      {phase === 'sniper-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language].sniper} · {sniperIndex + 1}/{snipersForNight.length}</span><h2>{actionPlayerName(currentSniperId)}</h2>
        <p>{roleInstructions[language].sniper}</p>
        <div className="choice-list">{activePlayers.filter(player => player.id !== currentSniperId).map(player => <button key={player.id} className={sniperTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setSniperTarget(player.id)}><span>{player.name}</span><i>{sniperTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!sniperTarget} onClick={submitSniperShot}>{copy.submit}</button>
        <button type="button" className="text-button" onClick={skipSniperShot}>{setupCopy.sniperSkip}</button>
      </div>}

      {phase === 'leader-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['good-leader']}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(leaderPromptIds[leaderPromptIndex])}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('leader-reveal')}>{copy.continue}</button>
      </div>}

      {phase === 'leader-reveal' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['good-leader']}</span><h2>{actionPlayerName(leaderPromptIds[leaderPromptIndex])}</h2>
        <p>{setupCopy.goodLeaderPrompt}</p>
        <button className="primary-button" onClick={() => completeGoodLeaderPrompt(true)}>{setupCopy.goodLeaderReveal}</button>
        <button type="button" className="text-button" onClick={() => completeGoodLeaderPrompt(false)}>{setupCopy.goodLeaderKeepSecret}</button>
      </div>}

      {phase === 'vote-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.vote} · {voterIndex + 1}/{eligibleVoterIds.length}</span><p>{copy.pass}</p><strong className="handoff-player">{currentVoter?.name}</strong><small>{copy.private}</small>
        {currentVoter && silencedTargets.includes(currentVoter.id) && <div className="session-note silence-notice">{mafiaSessionCopy[language].silencedVoteHandoff}</div>}
        <button className="primary-button" onClick={() => setPhase('vote')}>{copy.continue}</button>
      </div>}

      {phase === 'vote' && <div className="session-card">
        <span className="eyebrow">{copy.vote} · {voterIndex + 1}/{eligibleVoterIds.length}</span><h2>{currentVoter?.name}</h2>
        {currentVoter && silencedTargets.includes(currentVoter.id) && <div className="session-note silence-notice">{mafiaSessionCopy[language].silencedVoteHint}</div>}
        <div className="choice-list">{activePlayers.filter(player => player.id !== currentVoter?.id).map(player => <button key={player.id} className={voteTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(player.id)}><span>{player.name}</span><i>{voteTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button type="button" className={voteTarget === NO_ELIMINATION_TARGET ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(NO_ELIMINATION_TARGET)}>{setupCopy.noElimination}</button>
        <button className="primary-button" disabled={!voteTarget} onClick={castVote}>{copy.submit}</button>
      </div>}

      {phase === 'vote-result' && <div className="session-card">
        <span className="eyebrow">{copy.vote} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p>
        <div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div>
        <button className="primary-button" onClick={() => { setRound(value => value + 1); setPhase('night-intro'); }}>{copy.night} <span>↗</span></button>
      </div>}

      {phase === 'result' && <div className="session-card result-card">
        <span className="result-spark">✦</span><span className="eyebrow">{copy.result}</span><h2>{winner === 'mafia' ? copy.mafia : copy.citizen}</h2>
        <p>{winner === 'mafia' ? mafiaSessionCopy[language].mafiaWon : mafiaSessionCopy[language].townWon}</p>
        <div className="result-list">{players.map(player => <div key={player.id}><span>{player.name}</span><strong>{roleText[language][roleFor(player.id)]}</strong></div>)}</div>
        {tournament.length > 0 && <div className="result-list tournament-result-list">{tournament.slice(0, 5).map((entry, index) => <div key={entry.playerName}><span>{index + 1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}
        <RoundCompletionActions language={language} onRepeatGame={resetMatch} onChangeGame={onExit} onRestartNight={() => { if (onResetTournament()) onExit(); }}/>
      </div>}

      <footer className="session-footer"><span>{copy.players}: {activePlayers.length}/{players.length}</span><span>{copy.round} {round}</span></footer>
    </section>
  );
}
