import type { EngineResult, RandomSource } from "@/core/game-engine";
import type { Player } from "@/domain/types";
import type { GameViewer, Seat } from "@/core/seat";
import {
  mafiaEngine,
  validateMafiaState,
  type MafiaAction,
  type MafiaConfig,
  type MafiaModeratorMode,
  type MafiaState,
  type MafiaView,
} from "./engine";
import {
  defaultMafiaRoleCounts,
  getNightKillerId,
  getTownVoteWeight,
  NO_ELIMINATION_TARGET,
  resolveTownVote,
  type MafiaRoleCounts,
} from "./rules";

const PASS_AND_PLAY_DEVICE_ID = "fable-pass-and-play";
const EXTERNAL_MODERATOR_ID = "fable-external-moderator";
const EXTERNAL_MODERATOR_SEAT_ID = "fable-external-moderator-seat";

function createPlayerSeats(players: readonly Pick<Player, "id">[], deviceId: string): Seat[] {
  return players.map(player => ({ id: player.id, playerId: player.id, deviceId }));
}

export interface LegacyMafiaCheckpoint {
  readonly phase: string;
  readonly round: number;
  readonly roleIndex: number;
  readonly alive: readonly string[];
  readonly mafiaTarget: string;
  readonly silencedTargets: readonly string[];
  readonly silencerIndex: number;
  readonly doctorTargets: readonly string[];
  readonly doctorIndex: number;
  readonly detectiveTarget: string;
  readonly detectiveIndex: number;
  readonly investigationLog: readonly { readonly detectiveId: string; readonly targetId: string }[];
  readonly sniperShots: readonly { readonly sniperId: string; readonly targetId: string }[];
  readonly sniperUsedIds: readonly string[];
  readonly snipersForNight: readonly string[];
  readonly sniperIndex: number;
  readonly revealedGoodLeaderIds: readonly string[];
  readonly leaderPromptIds: readonly string[];
  readonly leaderPromptIndex: number;
  readonly pendingLeaderVote: {
    readonly voterIds: readonly string[];
    readonly targetIds: readonly string[];
  } | null;
  readonly pendingEliminations: readonly {
    readonly playerId: string;
    readonly ability: "boss-revenge" | "good-boy";
  }[];
  readonly eliminationContinuation: "day-report" | "vote-result";
  readonly moderatorReturnDestination?: "vote-result" | "result" | null;
  readonly voterIndex: number;
  readonly votes: readonly string[];
  readonly voteVoters: readonly string[];
  readonly winner: "mafia" | "town" | null;
  readonly awardClaimed: boolean;
  readonly nightSaved?: boolean;
  readonly lastEliminatedIds?: readonly string[];
}

function moderatorSeat(deviceId: string): Seat {
  return {
    id: EXTERNAL_MODERATOR_SEAT_ID,
    playerId: EXTERNAL_MODERATOR_ID,
    deviceId,
  };
}

export function createMafiaSession(
  players: readonly Pick<Player, "id" | "name">[],
  moderatorMode: MafiaModeratorMode,
  roleCounts: MafiaRoleCounts = defaultMafiaRoleCounts(players.length),
  rng: RandomSource = () => 0,
  deviceId = PASS_AND_PLAY_DEVICE_ID,
): EngineResult<MafiaState> {
  const config: MafiaConfig = {
    players: players.map(player => ({ id: player.id, name: player.name })),
    seats: createPlayerSeats(players, deviceId),
    moderatorMode,
    roleCounts,
    ...(moderatorMode === "external" ? { moderatorSeat: moderatorSeat(deviceId) } : {}),
  };
  return mafiaEngine.init(config, rng);
}

/** Restore old useSessionState keys as one versioned engine snapshot. */
export function restoreMafiaSession(
  players: readonly Pick<Player, "id" | "name">[],
  moderatorMode: MafiaModeratorMode,
  roleCounts: MafiaRoleCounts,
  rng: RandomSource,
  legacy: LegacyMafiaCheckpoint,
  deviceId = PASS_AND_PLAY_DEVICE_ID,
): EngineResult<MafiaState> {
  if (!legacy || !Array.isArray(players) || players.length < 4 || players.length > 20 ||
    !Number.isSafeInteger(legacy.round) || legacy.round < 1 ||
    !Number.isSafeInteger(legacy.roleIndex) || legacy.roleIndex < 0 || legacy.roleIndex >= players.length ||
    !Number.isSafeInteger(legacy.silencerIndex) || legacy.silencerIndex < 0 ||
    !Number.isSafeInteger(legacy.doctorIndex) || legacy.doctorIndex < 0 ||
    !Number.isSafeInteger(legacy.detectiveIndex) || legacy.detectiveIndex < 0 ||
    !Number.isSafeInteger(legacy.sniperIndex) || legacy.sniperIndex < 0 ||
    !Number.isSafeInteger(legacy.leaderPromptIndex) || legacy.leaderPromptIndex < 0 ||
    !Number.isSafeInteger(legacy.voterIndex) || legacy.voterIndex < 0 ||
    !Array.isArray(legacy.alive) || !Array.isArray(legacy.silencedTargets) ||
    !Array.isArray(legacy.doctorTargets) || !Array.isArray(legacy.investigationLog) ||
    !Array.isArray(legacy.sniperShots) || !Array.isArray(legacy.sniperUsedIds) ||
    !Array.isArray(legacy.snipersForNight) || !Array.isArray(legacy.revealedGoodLeaderIds) ||
    !Array.isArray(legacy.leaderPromptIds) || !Array.isArray(legacy.votes) ||
    !Array.isArray(legacy.voteVoters) || !Array.isArray(legacy.pendingEliminations) ||
    !(legacy.winner === null || legacy.winner === "mafia" || legacy.winner === "town")) {
    return { ok: false, error: { code: "invalid-state", message: "The saved Mafia checkpoint is malformed." } };
  }

  const created = createMafiaSession(players, moderatorMode, roleCounts, rng, deviceId);
  if (!created.ok) return created;

  const knownPhases = new Set([
    "intro", "role-handoff", "role-confirm", "role-card", "moderator-setup", "night-intro",
    "mafia-handoff", "mafia-action", "silencer-handoff", "silencer-action",
    "doctor-handoff", "doctor-action", "detective-handoff", "detective-action", "detective-result",
    "sniper-handoff", "sniper-action", "leader-handoff", "leader-reveal",
    "boss-revenge-handoff", "boss-revenge-action", "good-boy-handoff", "good-boy-action",
    "day-report", "day-discussion", "vote-handoff", "vote", "moderator-return", "vote-result", "result",
  ]);
  if (!knownPhases.has(legacy.phase)) {
    return { ok: false, error: { code: "invalid-state", message: "The saved Mafia phase is not recognized." } };
  }

  const ids = new Set(players.map(player => player.id));
  const assignments = created.value.assignments;
  const roles = new Map(assignments.map(item => [item.playerId, item.role]));
  const knownIds = (values: readonly string[]) => values.every(id => ids.has(id));
  if (!knownIds(legacy.alive) || new Set(legacy.alive).size !== legacy.alive.length ||
    !knownIds(legacy.silencedTargets) || !knownIds(legacy.doctorTargets) ||
    !knownIds(legacy.sniperUsedIds) || !knownIds(legacy.snipersForNight) ||
    !knownIds(legacy.revealedGoodLeaderIds) || !knownIds(legacy.leaderPromptIds) ||
    !legacy.votes.every(id => ids.has(id) || id === NO_ELIMINATION_TARGET) ||
    !knownIds(legacy.voteVoters) || new Set(legacy.voteVoters).size !== legacy.voteVoters.length ||
    legacy.investigationLog.some(item => !ids.has(item.detectiveId) || !ids.has(item.targetId)) ||
    legacy.sniperShots.some(item => !ids.has(item.sniperId) || !ids.has(item.targetId)) ||
    legacy.pendingEliminations.some(item =>
      !ids.has(item.playerId) ||
      (item.ability !== "boss-revenge" && item.ability !== "good-boy"),
    )) {
    return { ok: false, error: { code: "invalid-state", message: "The saved Mafia checkpoint contains unknown players." } };
  }
  if (legacy.votes.length !== legacy.voteVoters.length ||
    legacy.votes.length > players.length ||
    legacy.voteVoters.length > players.length ||
    (legacy.pendingLeaderVote !== null && (
      !Array.isArray(legacy.pendingLeaderVote.voterIds) ||
      !Array.isArray(legacy.pendingLeaderVote.targetIds) ||
      legacy.pendingLeaderVote.voterIds.some(id => !ids.has(id)) ||
      legacy.pendingLeaderVote.targetIds.some(id => !ids.has(id) && id !== NO_ELIMINATION_TARGET)
    ))) {
    return { ok: false, error: { code: "invalid-state", message: "The saved Mafia ballot is inconsistent." } };
  }

  const winnerIds = legacy.winner === null ? [] : players
    .filter(player =>
      legacy.alive.includes(player.id) &&
      (legacy.winner === "mafia"
        ? ["mafia-boss", "mafia", "silencer-mafia"].includes(roles.get(player.id) ?? "")
        : !["mafia-boss", "mafia", "silencer-mafia"].includes(roles.get(player.id) ?? "")),
    )
    .map(player => player.id);

  let restoredVoteOutcome: MafiaState["voteOutcome"] = null;
  if (!legacy.pendingLeaderVote && legacy.votes.length > 0 &&
    legacy.votes.length === legacy.voteVoters.length) {
    try {
      const weights = legacy.voteVoters.map(id =>
        getTownVoteWeight(roles.get(id) ?? "citizen", legacy.revealedGoodLeaderIds.includes(id)),
      );
      const result = resolveTownVote(
        legacy.voteVoters,
        legacy.votes,
        players.map(player => player.id),
        legacy.voteVoters,
        weights,
      );
      restoredVoteOutcome = {
        winnerId: result.winner,
        tied: result.tied,
        noElimination: result.noElimination,
      };
    } catch {
      return { ok: false, error: { code: "invalid-state", message: "The saved Mafia vote result is inconsistent." } };
    }
  }

  const candidate: MafiaState = {
    ...created.value,
    phase: legacy.phase as MafiaState["phase"],
    round: legacy.round,
    roleIndex: legacy.roleIndex,
    aliveIds: [...legacy.alive],
    nightKillerId: getNightKillerId(assignments, legacy.alive, legacy.round),
    mafiaTargetId: legacy.mafiaTarget || null,
    silencedTargetIds: [...legacy.silencedTargets],
    silencedForDayIds: legacy.silencedTargets.filter(id => legacy.alive.includes(id)),
    silencerIndex: legacy.silencerIndex,
    doctorTargetIds: [...legacy.doctorTargets],
    doctorIndex: legacy.doctorIndex,
    detectiveIndex: legacy.detectiveIndex,
    detectiveTargetId: legacy.detectiveTarget || null,
    investigationLog: legacy.investigationLog.map(item => ({
      ...item,
      targetRole: roles.get(item.targetId) ?? "citizen",
    })),
    sniperShots: legacy.sniperShots.map(item => ({ ...item })),
    sniperUsedIds: [...legacy.sniperUsedIds],
    sniperIdsForNight: [...legacy.snipersForNight],
    sniperIndex: legacy.sniperIndex,
    revealedGoodLeaderIds: [...legacy.revealedGoodLeaderIds],
    leaderPromptIds: [...legacy.leaderPromptIds],
    leaderPromptIndex: legacy.leaderPromptIndex,
    pendingLeaderVote: legacy.pendingLeaderVote
      ? {
        voterIds: [...legacy.pendingLeaderVote.voterIds],
        targetIds: [...legacy.pendingLeaderVote.targetIds],
      }
      : null,
    voterIds: [...legacy.voteVoters],
    voteTargetIds: [...legacy.votes],
    voterIndex: legacy.voterIndex,
    pendingEliminations: legacy.pendingEliminations.map(item => ({ ...item })),
    eliminationContinuation: legacy.eliminationContinuation,
    moderatorReturnDestination: legacy.phase === "moderator-return"
      ? (legacy.moderatorReturnDestination ?? (legacy.winner ? "result" : "vote-result"))
      : null,
    lastEliminatedIds: [...(legacy.lastEliminatedIds ?? [])],
    nightSaved: legacy.nightSaved ?? false,
    voteOutcome: restoredVoteOutcome,
    winner: legacy.winner,
    winnerAwardPlayerIds: winnerIds,
    winnerAwardClaimed: legacy.awardClaimed,
    lastActionAt: 0,
  };

  return validateMafiaState(candidate);
}

function viewerForSeat(state: MafiaState, seat: Seat): GameViewer {
  return {
    deviceId: seat.deviceId,
    seatIds: [
      ...state.seats.filter(item => item.deviceId === seat.deviceId).map(item => item.id),
      ...(state.moderatorSeat?.deviceId === seat.deviceId && state.moderatorSeat
        ? [state.moderatorSeat.id]
        : []),
    ],
    activeSeatId: seat.id,
  };
}

export function getMafiaSessionView(state: MafiaState, seat: Seat): MafiaView {
  return mafiaEngine.view(state, viewerForSeat(state, seat));
}

export function dispatchMafiaAction(
  state: MafiaState,
  seat: Seat,
  action: MafiaAction,
  now: number,
): EngineResult<MafiaState> {
  return mafiaEngine.reduce(state, action, { seat, now });
}

export function getMafiaModeratorSeat(state: MafiaState): Seat | null {
  return state.moderatorSeat ? { ...state.moderatorSeat } : null;
}
