import type { EngineContext, EngineError, EngineResult, GameEngine, RandomSource } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
import { validateSeatAssignments } from "@/core/seat";
import {
  assignMafiaRoles, defaultMafiaRoleCounts, determineMafiaWinner, getAvailableSniperIds,
  getMafiaEliminationAbility, getNightKillerId, getTownVoteWeight, isMafiaRole,
  NO_ELIMINATION_TARGET, resolveBossRevengeTarget, resolveGoodBoyChoice,
  resolveMafiaActionTarget, resolveNight, resolveSilencerTarget, resolveSniperShot,
  resolveTownVote, validateMafiaRoleCounts, type MafiaAssignment,
  type MafiaEliminationAbility, type MafiaRole, type MafiaRoleCounts,
} from "./rules";

export type MafiaModeratorMode = "pass" | "external";
export type MafiaPhase =
  | "intro" | "role-handoff" | "role-confirm" | "role-card" | "moderator-setup" | "night-intro"
  | "mafia-handoff" | "mafia-action" | "silencer-handoff" | "silencer-action"
  | "doctor-handoff" | "doctor-action" | "detective-handoff" | "detective-action" | "detective-result"
  | "sniper-handoff" | "sniper-action" | "leader-handoff" | "leader-reveal"
  | "boss-revenge-handoff" | "boss-revenge-action" | "good-boy-handoff" | "good-boy-action"
  | "day-report" | "day-discussion" | "vote-handoff" | "vote" | "moderator-return" | "vote-result" | "result";

export interface MafiaPlayer { readonly id: string; readonly name: string; }
export interface MafiaConfig {
  readonly players: readonly MafiaPlayer[];
  readonly seats: readonly Seat[];
  readonly moderatorMode: MafiaModeratorMode;
  readonly roleCounts?: MafiaRoleCounts;
  readonly moderatorSeat?: Seat;
}
export interface MafiaInvestigation {
  readonly detectiveId: string;
  readonly targetId: string;
  readonly targetRole: MafiaRole;
}
export interface MafiaPendingElimination {
  readonly playerId: string;
  readonly ability: MafiaEliminationAbility;
}
export interface MafiaVoteOutcome {
  readonly winnerId: string | null;
  readonly tied: boolean;
  readonly noElimination: boolean;
}

export interface MafiaState {
  readonly schema: 1;
  readonly gameId: "mafia";
  readonly players: readonly MafiaPlayer[];
  readonly seats: readonly Seat[];
  readonly moderatorMode: MafiaModeratorMode;
  readonly moderatorSeat: Seat | null;
  readonly roleCounts: MafiaRoleCounts;
  readonly assignments: readonly MafiaAssignment[];
  readonly phase: MafiaPhase;
  readonly round: number;
  readonly roleIndex: number;
  readonly aliveIds: readonly string[];
  readonly nightKillerId: string | null;
  readonly mafiaTargetId: string | null;
  readonly silencedTargetIds: readonly string[];
  readonly silencedForDayIds: readonly string[];
  readonly silencerIndex: number;
  readonly doctorTargetIds: readonly string[];
  readonly doctorIndex: number;
  readonly detectiveIndex: number;
  readonly detectiveTargetId: string | null;
  readonly investigationLog: readonly MafiaInvestigation[];
  readonly sniperShots: readonly { readonly sniperId: string; readonly targetId: string }[];
  readonly sniperUsedIds: readonly string[];
  readonly sniperIdsForNight: readonly string[];
  readonly sniperIndex: number;
  readonly revealedGoodLeaderIds: readonly string[];
  readonly leaderPromptIds: readonly string[];
  readonly leaderPromptIndex: number;
  readonly pendingLeaderVote: { readonly voterIds: readonly string[]; readonly targetIds: readonly string[] } | null;
  readonly voterIds: readonly string[];
  readonly voteTargetIds: readonly string[];
  readonly voterIndex: number;
  readonly pendingEliminations: readonly MafiaPendingElimination[];
  readonly eliminationContinuation: "day-report" | "vote-result";
  readonly moderatorReturnDestination: "vote-result" | "result" | null;
  readonly lastEliminatedIds: readonly string[];
  readonly nightSaved: boolean;
  readonly voteOutcome: MafiaVoteOutcome | null;
  readonly winner: "mafia" | "town" | null;
  readonly winnerAwardPlayerIds: readonly string[];
  readonly winnerAwardClaimed: boolean;
  readonly lastActionAt: number | null;
}

export type MafiaAction =
  | { readonly type: "start-match" }
  | { readonly type: "continue-moderator-setup" }
  | { readonly type: "reveal-role" }
  | { readonly type: "confirm-role" }
  | { readonly type: "advance-role-card" }
  | { readonly type: "advance-handoff" }
  | { readonly type: "begin-night" }
  | { readonly type: "submit-mafia-kill"; readonly targetId: string }
  | { readonly type: "submit-silencer-target"; readonly targetId: string }
  | { readonly type: "submit-doctor-target"; readonly targetId: string }
  | { readonly type: "submit-detective-target"; readonly targetId: string }
  | { readonly type: "close-investigation" }
  | { readonly type: "submit-sniper-shot"; readonly targetId: string }
  | { readonly type: "skip-sniper-shot" }
  | { readonly type: "advance-day-report" }
  | { readonly type: "start-day-vote" }
  | { readonly type: "submit-day-vote"; readonly targetId: string; readonly declaredGoodLeaderAloud?: boolean }
  | { readonly type: "resolve-good-leader"; readonly reveal: boolean }
  | { readonly type: "resolve-elimination"; readonly targetId: string | null }
  | { readonly type: "advance-vote-result" }
  | { readonly type: "complete-moderator-return" }
  | { readonly type: "claim-winner-award" };

export interface MafiaModeratorView {
  readonly assignments: readonly MafiaAssignment[];
  readonly mafiaTargetId: string | null;
  readonly silencedTargetIds: readonly string[];
  readonly doctorTargetIds: readonly string[];
  readonly investigationLog: readonly MafiaInvestigation[];
  readonly sniperShots: readonly { readonly sniperId: string; readonly targetId: string }[];
  readonly pendingEliminations: readonly MafiaPendingElimination[];
}
export type MafiaViewPhase = MafiaPhase | "waiting-role" | "waiting-night" | "waiting-day";
export interface MafiaView {
  readonly phase: MafiaViewPhase;
  readonly moderatorMode: MafiaModeratorMode;
  readonly round: number;
  readonly roleIndex: number;
  readonly aliveIds: readonly string[];
  readonly currentActorId: string | null;
  readonly currentActorRole: MafiaRole | null;
  readonly privateRole: MafiaRole | null;
  readonly privateMafiaTeammateIds: readonly string[];
  readonly privateInvestigationRole: MafiaRole | null;
  readonly availableTargetIds: readonly string[];
  readonly silencedForDayIds: readonly string[];
  readonly eliminatedIds: readonly string[];
  readonly voteProgress: number;
  readonly requiredVotes: number;
  readonly voteOutcome: MafiaVoteOutcome | null;
  readonly winner: "mafia" | "town" | null;
  readonly winnerAwardPlayerIds: readonly string[];
  readonly winnerAwardClaimed: boolean;
  readonly nightSaved: boolean;
  readonly canAdvanceHandoff: boolean;
  readonly canSubmitAction: boolean;
  readonly canCompleteModeratorReturn: boolean;
  readonly canDeclareGoodLeaderAloud: boolean;
  readonly goodLeaderDeclarationConfirmed: boolean;
  readonly isModerator: boolean;
  readonly moderator: MafiaModeratorView | null;
  readonly publicRoleAssignments: readonly MafiaAssignment[] | null;
}

function fail(code: EngineError["code"], message: string): EngineResult<never> {
  return { ok: false, error: { code, message } };
}
function sameSeat(a: Seat | undefined, b: Seat | undefined): boolean {
  return Boolean(a && b && a.id === b.id && a.playerId === b.playerId && a.deviceId === b.deviceId);
}
function roleOf(state: MafiaState, id: string): MafiaRole {
  return state.assignments.find(item => item.playerId === id)?.role ?? "citizen";
}
function livingRoleIds(state: MafiaState, role: MafiaRole): string[] {
  return state.assignments.filter(item => item.role === role && state.aliveIds.includes(item.playerId)).map(item => item.playerId);
}
function livingMafiaIds(state: MafiaState): string[] {
  return state.assignments.filter(item => isMafiaRole(item.role) && state.aliveIds.includes(item.playerId)).map(item => item.playerId);
}
function eligibleVoters(state: MafiaState): string[] {
  return state.aliveIds.filter(id => roleOf(state, id) === "citizen" || roleOf(state, id) === "good-leader");
}
function currentActorId(state: MafiaState): string | null {
  switch (state.phase) {
    case "role-handoff": case "role-confirm": case "role-card":
      return state.players[state.roleIndex]?.id ?? null;
    case "mafia-handoff": case "mafia-action":
      return state.nightKillerId;
    case "silencer-handoff": case "silencer-action":
      return livingRoleIds(state, "silencer-mafia")[state.silencerIndex] ?? null;
    case "doctor-handoff": case "doctor-action":
      return livingRoleIds(state, "doctor")[state.doctorIndex] ?? null;
    case "detective-handoff": case "detective-action": case "detective-result":
      return livingRoleIds(state, "detective")[state.detectiveIndex] ?? null;
    case "sniper-handoff": case "sniper-action":
      return state.sniperIdsForNight[state.sniperIndex] ?? null;
    case "leader-handoff": case "leader-reveal":
      return state.leaderPromptIds[state.leaderPromptIndex] ?? null;
    case "boss-revenge-handoff": case "boss-revenge-action": case "good-boy-handoff": case "good-boy-action":
      return state.pendingEliminations[0]?.playerId ?? null;
    case "vote-handoff": case "vote":
      return eligibleVoters(state)[state.voterIndex] ?? null;
    default:
      return null;
  }
}
function isModerator(state: MafiaState, seat: Seat): boolean {
  return state.moderatorMode === "external" && sameSeat(state.moderatorSeat ?? undefined, seat);
}
function authorizedActor(state: MafiaState, seat: Seat, actorId: string | null): boolean {
  if (state.moderatorMode === "external") return isModerator(state, seat);
  return Boolean(actorId && sameSeat(state.seats.find(item => item.playerId === actorId), seat));
}
function actionPhase(state: MafiaState, handoff: MafiaPhase, action: MafiaPhase): MafiaPhase {
  return state.moderatorMode === "pass" ? handoff : action;
}

function finishEliminations(
  state: MafiaState,
  eliminatedIds: readonly string[],
  continuation: "day-report" | "vote-result",
): MafiaState {
  const winner = determineMafiaWinner(state.assignments, state.aliveIds);
  const completed: MafiaState = winner
    ? {
      ...state,
      phase: "result",
      winner,
      winnerAwardPlayerIds: state.players.filter(player =>
        state.aliveIds.includes(player.id) &&
        (winner === "mafia" ? isMafiaRole(roleOf(state, player.id)) : !isMafiaRole(roleOf(state, player.id))),
      ).map(player => player.id),
      winnerAwardClaimed: false,
      pendingEliminations: [],
      lastEliminatedIds: [...eliminatedIds],
    }
    : {
      ...state,
      phase: continuation,
      pendingEliminations: [],
      lastEliminatedIds: [...eliminatedIds],
    };

  // External Moderator reviews aggregate outcomes only after the phone is returned.
  if (state.moderatorMode === "external" && continuation === "vote-result") {
    return {
      ...completed,
      phase: "moderator-return",
      moderatorReturnDestination: winner ? "result" : "vote-result",
    };
  }
  return { ...completed, moderatorReturnDestination: null };
}

function beginEliminationResolution(
  state: MafiaState,
  eliminatedIds: readonly string[],
  survivors: readonly string[],
  continuation: "day-report" | "vote-result",
): MafiaState {
  const queue = eliminatedIds.flatMap(playerId => {
    const ability = getMafiaEliminationAbility(roleOf(state, playerId));
    return ability ? [{ playerId, ability }] : [];
  });
  const next = {
    ...state,
    aliveIds: [...survivors],
    pendingEliminations: queue,
    eliminationContinuation: continuation,
    lastEliminatedIds: [...eliminatedIds],
  };
  if (!queue.length) return finishEliminations(next, eliminatedIds, continuation);
  const first = queue[0]!;
  return {
    ...next,
    phase: first.ability === "boss-revenge" ? "boss-revenge-handoff" : "good-boy-handoff",
  };
}

function resolveNightRound(state: MafiaState): MafiaState {
  const nightResult = resolveNight(state.mafiaTargetId, state.doctorTargetIds, state.aliveIds);
  const eliminated = new Set<string>(nightResult.eliminatedPlayerId ? [nightResult.eliminatedPlayerId] : []);
  for (const shot of state.sniperShots) {
    for (const id of resolveSniperShot(shot.sniperId, shot.targetId, state.assignments, state.aliveIds, state.doctorTargetIds)) {
      eliminated.add(id);
    }
  }
  const removed = state.aliveIds.filter(id => eliminated.has(id));
  const survivors = state.aliveIds.filter(id => !eliminated.has(id));
  const silencedForDayIds = state.silencedTargetIds.filter(id => survivors.includes(id));
  return beginEliminationResolution({
    ...state,
    silencedForDayIds,
    nightSaved: state.mafiaTargetId !== null && nightResult.saved,
  }, removed, survivors, "day-report");
}

function beginSnipers(state: MafiaState): MafiaState {
  const available = getAvailableSniperIds(state.assignments, state.aliveIds, state.sniperUsedIds);
  return available.length
    ? { ...state, phase: actionPhase(state, "sniper-handoff", "sniper-action"), sniperIdsForNight: available, sniperIndex: 0 }
    : resolveNightRound(state);
}
function beginDetectives(state: MafiaState): MafiaState {
  const detectives = livingRoleIds(state, "detective");
  return detectives.length
    ? { ...state, phase: actionPhase(state, "detective-handoff", "detective-action"), detectiveIndex: 0, detectiveTargetId: null }
    : beginSnipers(state);
}
function beginDoctors(state: MafiaState): MafiaState {
  const doctors = livingRoleIds(state, "doctor");
  return doctors.length
    ? { ...state, phase: actionPhase(state, "doctor-handoff", "doctor-action"), doctorIndex: 0, doctorTargetIds: [] }
    : beginDetectives(state);
}
function beginSilencers(state: MafiaState): MafiaState {
  const silencers = livingRoleIds(state, "silencer-mafia");
  return silencers.length
    ? { ...state, phase: actionPhase(state, "silencer-handoff", "silencer-action"), silencerIndex: 0 }
    : beginDoctors(state);
}

function resolveEliminationAction(state: MafiaState, targetId: string | null): EngineResult<MafiaState> {
  const current = state.pendingEliminations[0];
  if (!current) return fail("invalid-state", "No Mafia elimination ability is pending.");
  let target: string | null;
  try {
    target = current.ability === "boss-revenge"
      ? resolveBossRevengeTarget(current.playerId, targetId ?? "", state.aliveIds, livingMafiaIds(state))
      : resolveGoodBoyChoice(current.playerId, targetId, state.aliveIds);
  } catch {
    return fail("invalid-action", "The Mafia elimination target is not valid for this ability.");
  }
  const removed = target ? [...state.lastEliminatedIds, target] : [...state.lastEliminatedIds];
  const survivors = target ? state.aliveIds.filter(id => id !== target) : [...state.aliveIds];
  const queue = [...state.pendingEliminations.slice(1)];
  if (target) {
    const chained = getMafiaEliminationAbility(roleOf(state, target));
    if (chained) queue.push({ playerId: target, ability: chained });
  }
  const next = { ...state, aliveIds: survivors, lastEliminatedIds: removed, pendingEliminations: queue };
  if (queue.length) {
    const first = queue[0]!;
    return {
      ok: true,
      value: {
        ...next,
        phase: first.ability === "boss-revenge" ? "boss-revenge-handoff" : "good-boy-handoff",
      },
    };
  }
  return { ok: true, value: finishEliminations(next, removed, state.eliminationContinuation) };
}

function resolveTownBallot(state: MafiaState): EngineResult<MafiaState> {
  const revealed = new Set(state.revealedGoodLeaderIds);
  const weights = state.voterIds.map(id => getTownVoteWeight(roleOf(state, id), revealed.has(id)));
  let outcome: ReturnType<typeof resolveTownVote>;
  try {
    outcome = resolveTownVote(state.voterIds, state.voteTargetIds, state.aliveIds, eligibleVoters(state), weights);
  } catch {
    return fail("invalid-state", "The saved Mafia daytime ballot is inconsistent.");
  }
  const removed = outcome.winner;
  const survivors = removed ? state.aliveIds.filter(id => id !== removed) : [...state.aliveIds];
  const voteOutcome: MafiaVoteOutcome = {
    winnerId: removed,
    tied: outcome.tied,
    noElimination: outcome.noElimination,
  };
  const resolvedState = { ...state, voteOutcome };
  return {
    ok: true,
    value: beginEliminationResolution(resolvedState, removed ? [removed] : [], survivors, "vote-result"),
  };
}

function validPhase(value: string): value is MafiaPhase {
  return [
    "intro", "role-handoff", "role-confirm", "role-card", "moderator-setup", "night-intro",
    "mafia-handoff", "mafia-action", "silencer-handoff", "silencer-action",
    "doctor-handoff", "doctor-action", "detective-handoff", "detective-action", "detective-result",
    "sniper-handoff", "sniper-action", "leader-handoff", "leader-reveal",
    "boss-revenge-handoff", "boss-revenge-action", "good-boy-handoff", "good-boy-action",
    "day-report", "day-discussion", "vote-handoff", "vote", "moderator-return", "vote-result", "result",
  ].includes(value);
}

export function validateMafiaState(value: unknown): EngineResult<MafiaState> {
  if (!value || typeof value !== "object" || !validState(value as MafiaState)) {
    return fail("invalid-state", "The saved Mafia engine state is invalid.");
  }
  return { ok: true, value: value as MafiaState };
}

function validState(state: MafiaState): boolean {
  if (!state || typeof state !== "object" || state.schema !== 1 || state.gameId !== "mafia" ||
    !["pass", "external"].includes(state.moderatorMode) || !validPhase(state.phase) ||
    !Array.isArray(state.players) || !Array.isArray(state.seats) || !Array.isArray(state.assignments) ||
    !Array.isArray(state.aliveIds) || !Array.isArray(state.silencedTargetIds) ||
    !Array.isArray(state.silencedForDayIds) || !Array.isArray(state.doctorTargetIds) ||
    !Array.isArray(state.investigationLog) || !Array.isArray(state.sniperShots) ||
    !Array.isArray(state.sniperUsedIds) || !Array.isArray(state.sniperIdsForNight) ||
    !Array.isArray(state.revealedGoodLeaderIds) || !Array.isArray(state.leaderPromptIds) ||
    !Array.isArray(state.voterIds) || !Array.isArray(state.voteTargetIds) ||
    !Array.isArray(state.pendingEliminations) || !Array.isArray(state.lastEliminatedIds) ||
    !Array.isArray(state.winnerAwardPlayerIds) ||
    !Number.isSafeInteger(state.round) || state.round < 1 ||
    !Number.isSafeInteger(state.roleIndex) || state.roleIndex < 0 || state.roleIndex >= state.players.length ||
    !Number.isSafeInteger(state.silencerIndex) || state.silencerIndex < 0 ||
    !Number.isSafeInteger(state.doctorIndex) || state.doctorIndex < 0 ||
    !Number.isSafeInteger(state.detectiveIndex) || state.detectiveIndex < 0 ||
    !Number.isSafeInteger(state.sniperIndex) || state.sniperIndex < 0 ||
    !Number.isSafeInteger(state.leaderPromptIndex) || state.leaderPromptIndex < 0 ||
    !Number.isSafeInteger(state.voterIndex) || state.voterIndex < 0 ||
    !(state.moderatorReturnDestination === null || state.moderatorReturnDestination === "vote-result" || state.moderatorReturnDestination === "result") ||
    (state.phase === "moderator-return" && (state.moderatorMode !== "external" || state.moderatorReturnDestination === null)) ||
    (state.phase !== "moderator-return" && state.moderatorReturnDestination !== null) ||
    !(state.winner === null || state.winner === "mafia" || state.winner === "town") ||
    !(state.voteOutcome === null || (
      typeof state.voteOutcome.tied === "boolean" &&
      typeof state.voteOutcome.noElimination === "boolean" &&
      (state.voteOutcome.winnerId === null || typeof state.voteOutcome.winnerId === "string")
    )) ||
    !(state.lastActionAt === null || (Number.isFinite(state.lastActionAt) && state.lastActionAt >= 0)) ||
    !validateSeatAssignments(state.seats).ok ||
    new Set(state.players.map(player => player.id)).size !== state.players.length ||
    state.players.length !== state.seats.length ||
    state.assignments.length !== state.players.length) return false;

  if (state.moderatorMode === "external" && !state.moderatorSeat) return false;
  const ids = new Set(state.players.map(player => player.id));
  const assigned = new Set(state.assignments.map(item => item.playerId));
  const unique = (values: readonly string[]) => new Set(values).size === values.length;
  return assigned.size === ids.size && state.players.every(player => assigned.has(player.id)) &&
    unique(state.aliveIds) && state.aliveIds.every(id => ids.has(id)) &&
    state.silencedTargetIds.every(id => ids.has(id)) &&
    state.silencedForDayIds.every(id => ids.has(id)) &&
    state.doctorTargetIds.every(id => ids.has(id)) &&
    state.investigationLog.every(item => ids.has(item.detectiveId) && ids.has(item.targetId)) &&
    state.sniperShots.every(shot => ids.has(shot.sniperId) && ids.has(shot.targetId)) &&
    state.sniperUsedIds.every(id => ids.has(id)) &&
    state.sniperIdsForNight.every(id => ids.has(id)) &&
    state.revealedGoodLeaderIds.every(id => ids.has(id)) &&
    state.leaderPromptIds.every(id => ids.has(id)) &&
    state.voterIds.every(id => ids.has(id)) &&
    state.voteTargetIds.every(id => ids.has(id) || id === NO_ELIMINATION_TARGET) &&
    state.pendingEliminations.every(item => ids.has(item.playerId)) &&
    state.lastEliminatedIds.every(id => ids.has(id)) &&
    state.winnerAwardPlayerIds.every(id => ids.has(id));
}

export const mafiaEngine: GameEngine<MafiaConfig, MafiaState, MafiaAction, GameViewer, MafiaView> = {
  init(config: MafiaConfig, rng: RandomSource): EngineResult<MafiaState> {
    if (!config || !Array.isArray(config.players) || !Array.isArray(config.seats) ||
      config.players.length < 4 || config.players.length > 20 ||
      !["pass", "external"].includes(config.moderatorMode)) {
      return fail("invalid-config", "Mafia requires four to twenty players and a valid moderator mode.");
    }
    const ids = config.players.map(player => player.id);
    if (new Set(ids).size !== ids.length || config.players.some(player => !player.id.trim() || !player.name.trim())) {
      return fail("invalid-config", "Mafia player IDs and names must be non-empty and unique.");
    }
    const validatedSeats = validateSeatAssignments(config.seats);
    if (!validatedSeats.ok || validatedSeats.value.length !== config.players.length ||
      config.players.some(player => !validatedSeats.value.some(seat => seat.playerId === player.id))) {
      return fail("invalid-config", "Mafia seats must map one-to-one to the player roster.");
    }
    const roleCounts = config.roleCounts ?? defaultMafiaRoleCounts(config.players.length);
    try { validateMafiaRoleCounts(config.players.length, roleCounts); }
    catch { return fail("invalid-config", "The configured Mafia role distribution is invalid."); }

    let moderatorSeat: Seat | null = null;
    if (config.moderatorMode === "external") {
      const candidate = config.moderatorSeat;
      if (!candidate || !candidate.id.trim() || !candidate.playerId.trim() || !candidate.deviceId.trim() ||
        validatedSeats.value.some(seat => seat.id === candidate.id || seat.playerId === candidate.playerId)) {
        return fail("invalid-config", "External Moderator mode requires a separate moderator seat.");
      }
      moderatorSeat = { ...candidate };
    }
    let assignments: readonly MafiaAssignment[];
    try { assignments = assignMafiaRoles(config.players, rng, roleCounts); }
    catch { return fail("invalid-config", "Mafia roles could not be assigned."); }

    const state: MafiaState = {
      schema: 1,
      gameId: "mafia",
      players: config.players.map(player => ({ ...player })),
      seats: validatedSeats.value,
      moderatorMode: config.moderatorMode,
      moderatorSeat,
      roleCounts: { ...roleCounts },
      assignments,
      phase: "intro",
      round: 1,
      roleIndex: 0,
      aliveIds: ids,
      nightKillerId: null,
      mafiaTargetId: null,
      silencedTargetIds: [],
      silencedForDayIds: [],
      silencerIndex: 0,
      doctorTargetIds: [],
      doctorIndex: 0,
      detectiveIndex: 0,
      detectiveTargetId: null,
      investigationLog: [],
      sniperShots: [],
      sniperUsedIds: [],
      sniperIdsForNight: [],
      sniperIndex: 0,
      revealedGoodLeaderIds: [],
      leaderPromptIds: [],
      leaderPromptIndex: 0,
      pendingLeaderVote: null,
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
      pendingEliminations: [],
      eliminationContinuation: "day-report",
      moderatorReturnDestination: null,
      lastEliminatedIds: [],
      nightSaved: false,
      voteOutcome: null,
      winner: null,
      winnerAwardPlayerIds: [],
      winnerAwardClaimed: false,
      lastActionAt: null,
    };
    return validState(state) ? { ok: true, value: state } : fail("invalid-state", "Mafia state initialization failed.");
  },

  reduce(state: MafiaState, action: MafiaAction, context: EngineContext): EngineResult<MafiaState> {
    if (!validState(state)) return fail("invalid-state", "The saved Mafia state is invalid.");
    if (!action || typeof action.type !== "string" || !context?.seat ||
      !Number.isFinite(context.now) || context.now < 0) {
      return fail("invalid-action", "A valid Mafia action context is required.");
    }
    const roomControlRequired = (): boolean => state.moderatorMode === "external"
      ? isModerator(state, context.seat)
      : sameSeat(state.seats[0], context.seat);
    const actorRequired = (id: string | null): boolean => authorizedActor(state, context.seat, id);
    let next: MafiaState;

    switch (action.type) {
      case "start-match":
        if (state.phase !== "intro" || !roomControlRequired()) return fail("not-authorized", "Only the room controller may start Mafia.");
        next = { ...state, phase: state.moderatorMode === "pass" ? "role-handoff" : "moderator-setup", roleIndex: 0 };
        break;
      case "continue-moderator-setup":
        if (state.phase !== "moderator-setup" || !roomControlRequired()) return fail("not-authorized", "The external moderator must continue setup.");
        next = { ...state, phase: "night-intro" };
        break;
      case "reveal-role":
        if (state.phase !== "role-handoff" || !actorRequired(currentActorId(state))) return fail("not-authorized", "Only the current player may reveal their Mafia role.");
        next = { ...state, phase: "role-confirm" };
        break;
      case "confirm-role":
        if (state.phase !== "role-confirm" || !actorRequired(currentActorId(state))) return fail("not-authorized", "Only the current player may confirm their private role card.");
        next = { ...state, phase: "role-card" };
        break;
      case "advance-role-card":
        if (state.phase !== "role-card" || !actorRequired(currentActorId(state))) return fail("not-authorized", "Only the current player may conceal and finish their role card.");
        next = state.roleIndex < state.players.length - 1
          ? { ...state, roleIndex: state.roleIndex + 1, phase: "role-handoff" }
          : { ...state, phase: "night-intro" };
        break;
      case "advance-handoff": {
        const transitions: Partial<Record<MafiaPhase, MafiaPhase>> = {
          "mafia-handoff": "mafia-action", "silencer-handoff": "silencer-action",
          "doctor-handoff": "doctor-action", "detective-handoff": "detective-action",
          "sniper-handoff": "sniper-action", "leader-handoff": "leader-reveal",
          "boss-revenge-handoff": "boss-revenge-action", "good-boy-handoff": "good-boy-action",
          "vote-handoff": "vote",
        };
        const target = transitions[state.phase];
        if (!target || !actorRequired(currentActorId(state))) return fail("not-authorized", "Only the current Mafia actor may advance this private handoff.");
        next = { ...state, phase: target };
        break;
      }
      case "begin-night": {
        if (state.phase !== "night-intro" || !roomControlRequired()) return fail("not-authorized", "Only the room controller may begin the night.");
        const killer = getNightKillerId(state.assignments, state.aliveIds, state.round);
        const reset = {
          ...state,
          nightKillerId: killer,
          mafiaTargetId: null,
          silencedTargetIds: [],
          silencedForDayIds: [],
          nightSaved: false,
          silencerIndex: 0,
          doctorTargetIds: [],
          doctorIndex: 0,
          detectiveIndex: 0,
          detectiveTargetId: null,
          investigationLog: [],
          sniperShots: [],
          sniperIdsForNight: [],
          sniperIndex: 0,
          voterIds: [],
          voteTargetIds: [],
        };
        next = killer
          ? { ...reset, phase: actionPhase(reset, "mafia-handoff", "mafia-action") }
          : beginSilencers(reset);
        break;
      }
      case "submit-mafia-kill": {
        if (state.phase !== "mafia-action" || !state.nightKillerId || !actorRequired(state.nightKillerId)) return fail("not-authorized", "Only the selected Mafia killer may choose the night target.");
        let target: string;
        try { target = resolveMafiaActionTarget(action.targetId, state.aliveIds, livingMafiaIds(state)); }
        catch { return fail("invalid-action", "The Mafia kill target must be a living non-Mafia player."); }
        next = beginSilencers({ ...state, mafiaTargetId: target, silencedTargetIds: [], silencerIndex: 0 });
        break;
      }
      case "submit-silencer-target": {
        const actor = livingRoleIds(state, "silencer-mafia")[state.silencerIndex] ?? null;
        if (state.phase !== "silencer-action" || !actor || !actorRequired(actor)) return fail("not-authorized", "Only the current Silencer may choose a silence target.");
        let target: string;
        try { target = resolveSilencerTarget(action.targetId, state.silencedTargetIds, state.aliveIds, livingMafiaIds(state)); }
        catch { return fail("invalid-action", "The Silencer target must be alive and not already silenced this night."); }
        const targets = [...state.silencedTargetIds, target];
        const silencers = livingRoleIds(state, "silencer-mafia");
        next = state.silencerIndex < silencers.length - 1
          ? { ...state, silencedTargetIds: targets, silencerIndex: state.silencerIndex + 1, phase: actionPhase(state, "silencer-handoff", "silencer-action") }
          : beginDoctors({ ...state, silencedTargetIds: targets });
        break;
      }
      case "submit-doctor-target": {
        const actor = livingRoleIds(state, "doctor")[state.doctorIndex] ?? null;
        if (state.phase !== "doctor-action" || !actor || !actorRequired(actor)) return fail("not-authorized", "Only the current Doctor may choose a protection target.");
        if (!state.aliveIds.includes(action.targetId)) return fail("invalid-action", "Doctors may only protect living players.");
        const targets = [...state.doctorTargetIds, action.targetId];
        const doctors = livingRoleIds(state, "doctor");
        next = state.doctorIndex < doctors.length - 1
          ? { ...state, doctorTargetIds: targets, doctorIndex: state.doctorIndex + 1, phase: actionPhase(state, "doctor-handoff", "doctor-action") }
          : beginDetectives({ ...state, doctorTargetIds: targets });
        break;
      }
      case "submit-detective-target": {
        const actor = livingRoleIds(state, "detective")[state.detectiveIndex] ?? null;
        if (state.phase !== "detective-action" || !actor || !actorRequired(actor)) return fail("not-authorized", "Only the current Detective may investigate a player.");
        if (!state.aliveIds.includes(action.targetId) || action.targetId === actor) return fail("invalid-action", "A Detective must investigate another living player.");
        next = { ...state, detectiveTargetId: action.targetId, phase: "detective-result" };
        break;
      }
      case "close-investigation": {
        const actor = livingRoleIds(state, "detective")[state.detectiveIndex] ?? null;
        if (state.phase !== "detective-result" || !actor || !actorRequired(actor) || !state.detectiveTargetId) return fail("not-authorized", "Only the current Detective may close the private investigation.");
        const log = [...state.investigationLog, { detectiveId: actor, targetId: state.detectiveTargetId, targetRole: roleOf(state, state.detectiveTargetId) }];
        const detectives = livingRoleIds(state, "detective");
        next = state.detectiveIndex < detectives.length - 1
          ? { ...state, investigationLog: log, detectiveIndex: state.detectiveIndex + 1, detectiveTargetId: null, phase: actionPhase(state, "detective-handoff", "detective-action") }
          : beginSnipers({ ...state, investigationLog: log, detectiveTargetId: null });
        break;
      }
      case "submit-sniper-shot": {
        const actor = state.sniperIdsForNight[state.sniperIndex] ?? null;
        if (state.phase !== "sniper-action" || !actor || !actorRequired(actor) || state.sniperUsedIds.includes(actor)) return fail("not-authorized", "Only an available Sniper may take their one shot.");
        if (!state.aliveIds.includes(action.targetId) || action.targetId === actor) return fail("invalid-action", "A Sniper must target another living player.");
        const shots = [...state.sniperShots, { sniperId: actor, targetId: action.targetId }];
        const used = [...state.sniperUsedIds, actor];
        next = state.sniperIndex < state.sniperIdsForNight.length - 1
          ? { ...state, sniperShots: shots, sniperUsedIds: used, sniperIndex: state.sniperIndex + 1, phase: actionPhase(state, "sniper-handoff", "sniper-action") }
          : resolveNightRound({ ...state, sniperShots: shots, sniperUsedIds: used });
        break;
      }
      case "skip-sniper-shot": {
        const actor = state.sniperIdsForNight[state.sniperIndex] ?? null;
        if (state.phase !== "sniper-action" || !actor || !actorRequired(actor)) return fail("not-authorized", "Only the current Sniper may skip their turn.");
        next = state.sniperIndex < state.sniperIdsForNight.length - 1
          ? { ...state, sniperIndex: state.sniperIndex + 1, phase: actionPhase(state, "sniper-handoff", "sniper-action") }
          : resolveNightRound(state);
        break;
      }
      case "resolve-elimination": {
        if (!["boss-revenge-action", "good-boy-action"].includes(state.phase) || !actorRequired(state.pendingEliminations[0]?.playerId ?? null)) {
          return fail("not-authorized", "Only the eliminated player with a pending ability may act.");
        }
        const resolved = resolveEliminationAction(state, action.targetId);
        if (!resolved.ok) return resolved;
        next = resolved.value;
        break;
      }
      case "advance-day-report":
        if (state.phase !== "day-report" || !roomControlRequired()) return fail("not-authorized", "Only the room controller may advance the day report.");
        next = { ...state, phase: "day-discussion" };
        break;
      case "start-day-vote": {
        if (state.phase !== "day-discussion" || !roomControlRequired()) return fail("not-authorized", "Only the room controller may start the town vote.");
        const eligible = eligibleVoters(state);
        next = {
          ...state,
          voterIds: [],
          voteTargetIds: [],
          voterIndex: 0,
          leaderPromptIds: [],
          leaderPromptIndex: 0,
          pendingLeaderVote: null,
          phase: eligible.length ? "vote-handoff" : (state.moderatorMode === "external" ? "moderator-return" : "vote-result"),
          moderatorReturnDestination: eligible.length ? null : (state.moderatorMode === "external" ? "vote-result" : null),
          voteOutcome: eligible.length ? null : { winnerId: null, tied: false, noElimination: true },
        };
        break;
      }
      case "submit-day-vote": {
        const eligible = eligibleVoters(state);
        const actor = eligible[state.voterIndex] ?? null;
        if (state.phase !== "vote" || !actor || !actorRequired(actor)) return fail("not-authorized", "Only the current eligible voter may submit a daytime vote.");
        if (action.targetId !== NO_ELIMINATION_TARGET &&
          (!state.aliveIds.includes(action.targetId) || action.targetId === actor)) {
          return fail("invalid-action", "A daytime vote must target another living player or choose no elimination.");
        }
        if (action.declaredGoodLeaderAloud && roleOf(state, actor) !== "good-leader") {
          return fail("invalid-action", "Only the Good Leader may confirm a verbal identity reveal.");
        }
        const voterIds = [...state.voterIds, actor];
        const targetIds = [...state.voteTargetIds, action.targetId];
        const revealedGoodLeaderIds = action.declaredGoodLeaderAloud
          ? [...new Set([...state.revealedGoodLeaderIds, actor])]
          : [...state.revealedGoodLeaderIds];
        const ballotState = { ...state, voterIds, voteTargetIds: targetIds, revealedGoodLeaderIds };
        if (voterIds.length < eligible.length) {
          next = { ...ballotState, voterIndex: state.voterIndex + 1, phase: "vote-handoff" };
        } else {
          const resolved = resolveTownBallot(ballotState);
          if (!resolved.ok) return resolved;
          next = resolved.value;
        }
        break;
      }
      case "resolve-good-leader": {
        const actor = state.leaderPromptIds[state.leaderPromptIndex] ?? null;
        if (state.phase !== "leader-reveal" || !actor || !actorRequired(actor)) return fail("not-authorized", "Only the current Good Leader may decide whether to reveal.");
        const revealed = action.reveal
          ? [...new Set([...state.revealedGoodLeaderIds, actor])]
          : [...state.revealedGoodLeaderIds];
        if (state.leaderPromptIndex < state.leaderPromptIds.length - 1) {
          next = { ...state, revealedGoodLeaderIds: revealed, leaderPromptIndex: state.leaderPromptIndex + 1, phase: actionPhase(state, "leader-handoff", "leader-reveal") };
        } else {
          if (!state.pendingLeaderVote) return fail("invalid-state", "The pending Good Leader ballot is missing.");
          const resolved = resolveTownBallot({
            ...state,
            revealedGoodLeaderIds: revealed,
            voterIds: state.pendingLeaderVote.voterIds,
            voteTargetIds: state.pendingLeaderVote.targetIds,
            pendingLeaderVote: null,
            leaderPromptIds: [],
          });
          if (!resolved.ok) return resolved;
          next = resolved.value;
        }
        break;
      }
      case "complete-moderator-return":
        if (state.phase !== "moderator-return" || state.moderatorMode !== "external" ||
          !roomControlRequired() || !state.moderatorReturnDestination) {
          return fail("not-authorized", "Only the external moderator may review the returned daytime result.");
        }
        next = { ...state, phase: state.moderatorReturnDestination, moderatorReturnDestination: null };
        break;
      case "advance-vote-result":
        if (state.phase !== "vote-result" || !roomControlRequired()) return fail("not-authorized", "Only the room controller may start the next night.");
        next = {
          ...state,
          phase: "night-intro",
          moderatorReturnDestination: null,
          round: state.round + 1,
          nightKillerId: null,
          mafiaTargetId: null,
          silencedTargetIds: [],
          doctorTargetIds: [],
          detectiveTargetId: null,
          investigationLog: [],
          sniperShots: [],
          sniperIdsForNight: [],
          sniperIndex: 0,
          silencerIndex: 0,
          doctorIndex: 0,
          detectiveIndex: 0,
          voterIndex: 0,
          voterIds: [],
          voteTargetIds: [],
          voteOutcome: null,
          pendingLeaderVote: null,
          leaderPromptIds: [],
          pendingEliminations: [],
          lastEliminatedIds: [],
          nightSaved: false,
        };
        break;
      case "claim-winner-award":
        if (state.phase !== "result" || !roomControlRequired() || state.winnerAwardClaimed) return fail("conflict", "Mafia winner points have already been claimed.");
        next = { ...state, winnerAwardClaimed: true };
        break;
      default:
        return fail("invalid-action", "The Mafia action is not supported.");
    }

    next = { ...next, lastActionAt: context.now };
    return validState(next) ? { ok: true, value: next } : fail("invalid-state", "The Mafia action produced an inconsistent state.");
  },

  view(state: MafiaState, viewer: GameViewer): MafiaView {
    const actorId = currentActorId(state);
    const actorSeat = actorId ? state.seats.find(seat => seat.playerId === actorId) : undefined;
    const moderator = Boolean(
      state.moderatorMode === "external" &&
      state.moderatorSeat &&
      viewer?.deviceId === state.moderatorSeat.deviceId &&
      viewer?.seatIds?.includes(state.moderatorSeat.id) &&
      viewer?.activeSeatId === state.moderatorSeat.id,
    );
    const actorActive = Boolean(
      state.moderatorMode === "pass" &&
      actorSeat &&
      viewer &&
      viewer.deviceId === actorSeat.deviceId &&
      viewer.activeSeatId === actorSeat.id &&
      viewer.seatIds.includes(actorSeat.id),
    );
    const roleSeat = state.seats.find(seat => seat.playerId === state.players[state.roleIndex]?.id);
    const roleCardActive = Boolean(
      state.phase === "role-card" &&
      state.moderatorMode === "pass" &&
      roleSeat &&
      roleSeat.id === viewer?.activeSeatId &&
      roleSeat.deviceId === viewer?.deviceId &&
      viewer?.seatIds?.includes(roleSeat.id),
    );
    const privateRole = roleCardActive ? roleOf(state, roleSeat!.playerId) : null;
    const teammates = privateRole && isMafiaRole(privateRole)
      ? state.assignments.filter(item => isMafiaRole(item.role) && item.playerId !== roleSeat!.playerId).map(item => item.playerId)
      : [];
    const investigationRole = state.phase === "detective-result" && (actorActive || moderator) && state.detectiveTargetId
      ? roleOf(state, state.detectiveTargetId)
      : null;
    const rolePrivatePhases: MafiaPhase[] = ["role-handoff", "role-confirm", "role-card", "moderator-setup"];
    const nightPrivatePhases: MafiaPhase[] = [
      "mafia-handoff", "mafia-action", "silencer-handoff", "silencer-action",
      "doctor-handoff", "doctor-action", "detective-handoff", "detective-action", "detective-result",
      "sniper-handoff", "sniper-action",
    ];
    const dayPrivatePhases: MafiaPhase[] = [
      "leader-handoff", "leader-reveal", "vote-handoff", "vote", "moderator-return",
    ];
    const hiddenModeratorDetails = [
      "leader-handoff", "leader-reveal", "vote-handoff", "vote", "moderator-return",
      "boss-revenge-handoff", "boss-revenge-action", "good-boy-handoff", "good-boy-action",
    ].includes(state.phase);
    const hiddenBallotProgress = ["vote-handoff", "vote", "moderator-return"].includes(state.phase);
    const visiblePhase: MafiaViewPhase = moderator || actorActive
      ? state.phase
      : rolePrivatePhases.includes(state.phase)
        ? "waiting-role"
        : nightPrivatePhases.includes(state.phase)
          ? "waiting-night"
          : dayPrivatePhases.includes(state.phase)
            ? "waiting-day"
            : (state.phase === "boss-revenge-handoff" || state.phase === "boss-revenge-action" ||
               state.phase === "good-boy-handoff" || state.phase === "good-boy-action")
              ? (state.eliminationContinuation === "vote-result" ? "waiting-day" : "waiting-night")
              : state.phase;
    const moderatorView: MafiaModeratorView | null = moderator && !hiddenModeratorDetails ? {
      assignments: state.assignments,
      mafiaTargetId: state.mafiaTargetId,
      silencedTargetIds: state.silencedTargetIds,
      doctorTargetIds: state.doctorTargetIds,
      investigationLog: state.investigationLog,
      sniperShots: state.sniperShots,
      pendingEliminations: state.pendingEliminations,
    } : null;
    const canAct = actorActive || moderator;
    const targets = state.phase === "mafia-action"
      ? state.aliveIds.filter(id => !isMafiaRole(roleOf(state, id)))
      : state.phase === "silencer-action"
        ? state.aliveIds.filter(id => !state.silencedTargetIds.includes(id))
        : state.phase === "doctor-action"
          ? [...state.aliveIds]
          : state.phase === "detective-action"
            ? state.aliveIds.filter(id => id !== actorId)
            : state.phase === "sniper-action"
              ? state.aliveIds.filter(id => id !== actorId)
              : state.phase === "boss-revenge-action"
                ? state.aliveIds.filter(id => !isMafiaRole(roleOf(state, id)))
                : state.phase === "good-boy-action"
                  ? [...state.aliveIds, NO_ELIMINATION_TARGET]
                  : state.phase === "vote"
                    ? state.aliveIds.filter(id => id !== actorId).concat(NO_ELIMINATION_TARGET)
                    : [];
    return {
      phase: visiblePhase,
      moderatorMode: state.moderatorMode,
      round: state.round,
      roleIndex: state.roleIndex,
      aliveIds: state.phase === "moderator-return" ? state.players.map(player => player.id) : [...state.aliveIds],
      currentActorId: canAct ? actorId : null,
      currentActorRole: canAct && actorId && (!hiddenModeratorDetails || actorActive) ? roleOf(state, actorId) : null,
      privateRole,
      privateMafiaTeammateIds: roleCardActive ? teammates : [],
      privateInvestigationRole: investigationRole,
      availableTargetIds: canAct ? targets : [],
      silencedForDayIds: ["day-report", "day-discussion", "vote-handoff", "vote", "vote-result"].includes(state.phase)
        ? [...state.silencedForDayIds]
        : [],
      eliminatedIds: state.phase === "moderator-return" ? [] : [...state.lastEliminatedIds],
      voteProgress: hiddenBallotProgress ? 0 : state.voterIds.length,
      requiredVotes: hiddenBallotProgress ? 0 : eligibleVoters(state).length,
      voteOutcome: state.phase === "moderator-return" ? null : state.voteOutcome,
      winner: state.phase === "moderator-return" ? null : state.winner,
      winnerAwardPlayerIds: state.phase === "moderator-return" ? [] : [...state.winnerAwardPlayerIds],
      winnerAwardClaimed: state.phase === "moderator-return" ? false : state.winnerAwardClaimed,
      nightSaved: state.nightSaved,
      canAdvanceHandoff: [
        "mafia-handoff", "silencer-handoff", "doctor-handoff", "detective-handoff",
        "sniper-handoff", "leader-handoff", "boss-revenge-handoff", "good-boy-handoff", "vote-handoff",
      ].includes(state.phase) && canAct,
      canSubmitAction: canAct && !state.phase.endsWith("handoff") && state.phase !== "moderator-return",
      canCompleteModeratorReturn: moderator && state.phase === "moderator-return",
      canDeclareGoodLeaderAloud: Boolean(
        canAct &&
        state.phase === "vote" &&
        actorId &&
        roleOf(state, actorId) === "good-leader" &&
        !state.revealedGoodLeaderIds.includes(actorId)
      ),
      goodLeaderDeclarationConfirmed: Boolean(
        canAct &&
        state.phase === "vote" &&
        actorId &&
        roleOf(state, actorId) === "good-leader" &&
        state.revealedGoodLeaderIds.includes(actorId)
      ),
      isModerator: moderator,
      moderator: moderatorView,
      publicRoleAssignments: state.phase === "result" || (moderator && !hiddenModeratorDetails) ? state.assignments : null,
    };
  },
};
